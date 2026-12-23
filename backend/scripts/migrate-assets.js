// One-time (re-runnable) migration of Asset documents to the simplified model.
//   node --env-file=.env scripts/migrate-assets.js            DRY RUN: prints counts only, writes nothing
//   node --env-file=.env scripts/migrate-assets.js --write    applies it
// Old fields are removed with $unset. Documents already migrated are skipped, so running it again changes nothing.
import mongoose from "mongoose";
import { connect } from "../lib/db.js";
import { mapAsset } from "../lib/asset-map.js";

const OLD = ["seedKey", "legacyPath", "fileName", "ext", "visibility", "reviewReason", "status", "ambiguousFile", "bytes", "sha256", "duplicateOf", "publicPath", "linkedFrom"];
const write = process.argv.includes("--write");
await connect();
const col = mongoose.connection.collection("assets");
const docs = await col.find({}).toArray();
const tally = (arr) => arr.reduce((o, k) => ((o[k] = (o[k] ?? 0) + 1), o), {});

const todo = [], skipped = [];
for (const d of docs) (d.legacyPath !== undefined || OLD.some((k) => d[k] !== undefined) ? todo : skipped).push(d);
const plan = todo.map((d) => {
  const m = mapAsset({ legacyPath: d.legacyPath ?? String(d.url ?? "").replace(/^\/files\//, ""), fileName: d.fileName ?? "", ext: d.ext ?? "", group: d.group, visibility: d.visibility, status: d.status, reviewReason: d.reviewReason, ambiguousFile: d.ambiguousFile });
  const set = Object.fromEntries(Object.entries({ ...m, ...(d.title ? { title: d.title } : {}), ...(d.url ? { url: d.url } : {}) }).filter(([, v]) => v !== undefined)); // no nulls
  return { _id: d._id, set, unsetFields: OLD.filter((k) => d[k] !== undefined) };
});
const urls = plan.map((p) => p.set.url), dupUrls = urls.length - new Set(urls).size;
console.log(`${write ? "WRITE" : "DRY RUN"} — assets collection`);
console.log(`  documents total:        ${docs.length}`);
console.log(`  already migrated:       ${skipped.length}`);
console.log(`  to migrate:             ${plan.length}`);
console.log(`  new kind:               ${JSON.stringify(tally(plan.map((p) => p.set.kind)))}`);
console.log(`  new group:              ${JSON.stringify(tally(plan.map((p) => p.set.group)))}`);
console.log(`  public / not public:    ${plan.filter((p) => p.set.isPublic).length} / ${plan.filter((p) => !p.set.isPublic).length}`);
console.log(`  with a note:            ${plan.filter((p) => p.set.note).length}`);
console.log(`  empty titles:           ${plan.filter((p) => !p.set.title).length}`);
console.log(`  duplicate urls:         ${dupUrls}`);
console.log(`  fields to $unset (sum): ${plan.reduce((n, p) => n + p.unsetFields.length, 0)} across ${OLD.length} old field names`);

if (dupUrls) { console.error("Duplicate urls: aborting."); process.exit(1); }
if (!write) { console.log("\nNothing written. Re-run with --write to apply."); await mongoose.disconnect(); process.exit(0); }

// The old unique indexes must go first: once documents lose legacyPath/seedKey they would all collide on null.
for (const idx of ["legacyPath_1", "seedKey_1"]) { try { await col.dropIndex(idx); console.log(`  dropped index ${idx}`); } catch { /* not present */ } }
if (plan.length) {
  const r = await col.bulkWrite(plan.map((p) => ({ updateOne: { filter: { _id: p._id }, update: { $set: p.set, $unset: Object.fromEntries(p.unsetFields.map((k) => [k, ""])) } } })));
  console.log(`  modified: ${r.modifiedCount}`);
}
// New unique index on the public link.
await col.createIndex({ url: 1 }, { unique: true, name: "url_1" });
console.log("done.");
await mongoose.disconnect();

// Proves scripts/migrate-assets.js on a throw-away in-memory MongoDB filled with OLD-format asset documents
// (taken from data/assets.json): dry run writes nothing, --write migrates, a second --write changes nothing,
// and the seed afterwards creates 0 assets.
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const mongod = await MongoMemoryServer.create();
const uri = mongod.getUri("johnjose");
const run = (...args) => execFileSync("node", ["scripts/migrate-assets.js", ...args], { env: { ...process.env, MONGODB_URI: uri }, encoding: "utf8" });
const old = JSON.parse(fs.readFileSync("../data/assets.json", "utf8")).map(({ sourceUrls, linkTexts, ...a }) => a); // the shape the old model stored
await mongoose.connect(uri);
const col = mongoose.connection.collection("assets");
await col.createIndex({ legacyPath: 1 }, { unique: true }); await col.createIndex({ seedKey: 1 }, { unique: true, sparse: true });
await col.insertMany(old.map((a) => ({ ...a, createdAt: new Date(), updatedAt: new Date() })));

const dry = run();
console.log(dry.split("\n").filter((l) => /documents total|already|to migrate|public \/|empty|duplicate/.test(l)).join("\n"));
assert.equal(await col.countDocuments({ legacyPath: { $exists: true } }), old.length, "dry run wrote something");
const w1 = run("--write"); assert.match(w1, /modified: 266/);
assert.equal(await col.countDocuments({ $or: [{ legacyPath: { $exists: true } }, { visibility: { $exists: true } }, { sha256: { $exists: true } }, { seedKey: { $exists: true } }] }), 0, "old fields remain");
const sample = await col.findOne({ url: "/files/Brochures/digital_vlsi_fdp.pdf" });
assert.deepEqual(Object.keys(sample).sort(), ["_id", "createdAt", "group", "isPublic", "kind", "title", "updatedAt", "url"].sort());
const w2 = run("--write"); assert.match(w2, /already migrated:\s+266/); assert.match(w2, /to migrate:\s+0/);
assert.equal(await col.countDocuments(), old.length);
assert.equal(await col.countDocuments({ isPublic: true }), 160);
const idx = (await col.indexes()).map((i) => i.name); assert.ok(idx.includes("url_1") && !idx.includes("legacyPath_1"), "indexes");

// The seed after migration must find every asset by url and create none.
Object.assign(process.env, { MONGODB_URI: uri, ADMIN_EMAIL: "", ADMIN_PASSWORD: "" });
const { seed } = await import("../seed.js"); const M = await import("../models/index.js");
await M.Asset.syncIndexes();
const r1 = await seed(); assert.equal(r1.created.Asset ?? 0, 0, "seed created assets after migration");
console.log("migration test passed: dry run wrote nothing; migrated 266; re-run changed nothing; seed created 0 assets");
await mongoose.disconnect(); await mongod.stop(); process.exit(0);

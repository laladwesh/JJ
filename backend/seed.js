// Idempotent seed from ../data/*.json (written by `npm run parse` at the repo root).
//   npm run seed               create missing documents only; never touches documents the owner has edited
//   npm run seed:overwrite     also reset seeded documents (by seedKey) to the scraped values
// Re-running is always safe: every document has a unique seedKey and is looked up by it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connect } from "./lib/db.js";
import * as M from "./models/index.js";
import { mapAsset } from "./lib/asset-map.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA = process.env.DATA_DIR ?? path.join(here, "..", "data");
const overwrite = process.argv.includes("--overwrite");
if (process.env.NODE_ENV === "production" && overwrite && !process.argv.includes("--force"))
  throw new Error("Refusing --overwrite in production without --force (it would reset owner edits).");

const J = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));
const d = (s) => (s ? new Date(s + "T00:00:00Z") : null);
const created = {}, updated = {};
/** Like put(), but the natural key is a filter (assets are keyed by their url). */
async function putBy(Model, filter, data) {
  const ex = await Model.findOne(filter);
  if (!ex) { bump(created, Model.modelName); return Model.create(data); }
  if (overwrite) { bump(updated, Model.modelName); ex.set(data); await ex.save(); }
  return ex;
}
const bump = (o, k) => { o[k] = (o[k] ?? 0) + 1; };

/** Find by seedKey; create when missing; reset only with --overwrite. */
async function put(Model, seedKey, data) {
  const ex = await Model.findOne({ seedKey });
  if (!ex) { bump(created, Model.modelName); return Model.create({ ...data, seedKey }); }
  if (overwrite) { bump(updated, Model.modelName); ex.set(data); await ex.save(); }
  return ex;
}

export async function seed() {
  for (const o of [created, updated]) for (const k of Object.keys(o)) delete o[k];
  // First OWNER, only when none exists.
  const email = process.env.ADMIN_EMAIL, pw = process.env.ADMIN_PASSWORD;
  if (email && pw && !(await M.User.findOne({ role: "OWNER" }))) {
    await M.User.create({ email, name: "Owner", role: "OWNER", passwordHash: await bcrypt.hash(pw, 12) });
    bump(created, "User");
  }

  const assetId = new Map();
  for (const a of J("assets.json")) {
    const data = mapAsset(a); // old scrape record -> simplified Asset (see lib/asset-map.js)
    const r = await putBy(M.Asset, { url: data.url }, data);
    assetId.set(a.seedKey, r._id);
  }

  const prof = J("profile.json"), p = prof.profile;
  await put(M.SiteProfile, "profile", {
    name: p.name, title: p.title, department: p.department, institute: p.institute, address: p.address, office: p.office,
    phone: p.phone, email: p.email, intro: p.introText, labName: p.labName, labUrl: p.labUrl,
    portrait: assetId.get(p.portraitAssetKey) ?? null, logo: assetId.get(p.logoAssetKey) ?? null,
  });
  for (const x of prof.researchAreas) await put(M.ResearchArea, x.seedKey, { title: x.title, order: x.order });
  for (const x of prof.externalProfiles) await put(M.ExternalProfile, x.seedKey, { label: x.label, url: x.url, kind: x.kind, order: x.order });
  for (const x of prof.education) await put(M.Education, x.seedKey, { degree: x.degree, institution: x.institution, institutionUrl: x.institutionUrl, location: x.location, yearsText: x.yearsText, startYear: x.startYear, endYear: x.endYear, order: x.order });
  for (const x of prof.experience) await put(M.Experience, x.seedKey, { role: x.role, organisation: x.organisation, organisationUrl: x.organisationUrl, periodText: x.periodText, order: x.order });

  for (const n of J("news.json")) await put(M.NewsItem, n.seedKey, { rawDate: n.rawDate, date: d(n.date), year: n.year, dateNote: n.dateNote, text: n.text, links: n.links, category: n.category, sourceOrder: n.sourceOrder });
  for (const x of J("projects.json")) await put(M.Project, x.seedKey, { code: x.code, title: x.title, url: x.url, subtitle: x.subtitle, agency: x.agency, durationText: x.durationText, startDate: d(x.startDate), endDate: d(x.endDate), fundingText: x.fundingText, fundingLakhs: x.fundingLakhs, statusRaw: x.statusRaw, status: x.status, statusNote: x.statusNote, johnJoseRole: x.johnJoseRole, people: x.people, order: x.sourceOrder });
  for (const x of J("publications.json")) await put(M.Publication, x.seedKey, { code: x.code, type: x.type, year: x.year, title: x.title, authors: x.authors, venue: x.venue, venueShort: x.venueShort, doi: x.doi, doiUrl: x.doiUrl, pdfLegacyPath: x.pdfLegacyPath, pdfAsset: assetId.get(x.pdfAssetKey) ?? null, otherLinks: x.otherLinks, order: x.sourceOrder });
  for (const x of J("courses.json")) await put(M.Course, x.seedKey, { year: x.year, semesterRaw: x.semesterRaw, term: x.term, code: x.code, title: x.title, level: x.level, note: x.note });
  for (const x of J("team.json")) await put(M.TeamMember, x.seedKey, { personKey: x.personKey, category: x.category, role: x.role, honorific: x.honorific, name: x.name, profileUrl: x.profileUrl, photo: assetId.get(x.photoAssetKey) ?? null, designation: x.designation, joinedText: x.joinedText, periodText: x.periodText, startYear: x.startYear, endYear: x.endYear, researchTopic: x.researchTopic, thesisTitle: x.thesisTitle, thesisDateText: x.thesisDateText, coSupervisors: x.coSupervisors, background: x.background, currentAffiliation: x.currentAffiliation, firstJob: x.firstJob, honours: x.honours, order: x.sourceOrder });

  for (const e of J("events.json")) {
    const ev = await put(M.Event, e.seedKey, { slug: e.slug, title: e.title, kind: e.kind, sponsor: e.sponsor, year: e.year, dateText: e.dateText, startDate: d(e.startDate), endDate: d(e.endDate), dateNote: e.dateNote, mode: e.mode, summary: e.summary, legacyPath: e.legacyPath, fromTeachingTable: e.fromTeachingTable, archived: e.archiveOnly, sourceOrder: e.sourceOrder });
    for (const s of e.sections) await put(M.EventSection, `${e.seedKey}-sec-${s.order}`, { event: ev._id, heading: s.heading, body: s.body, legacyPage: s.legacyPage, archived: /tourist\.html$/.test(s.legacyPage ?? ""), order: s.order });
    let i = 0;
    for (const l of e.resources) await put(M.EventLink, `${e.seedKey}-link-${++i}`, { event: ev._id, label: l.text, url: l.url, order: i });
  }
  return { created: { ...created }, updated: { ...updated }, overwrite };
}

// Run directly: `node --env-file=.env seed.js`
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await connect();
  await Promise.all(Object.values(M.ALL).map((m) => m.syncIndexes()));
  const r = await seed();
  const total = Object.values(r.created).reduce((a, b) => a + b, 0);
  console.log(total ? "created:" : "nothing new created.", total ? r.created : "", r.overwrite ? `updated: ${JSON.stringify(r.updated)}` : "");
  await mongoose.disconnect();
}

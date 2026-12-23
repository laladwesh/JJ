// Read-only public API. Never returns passwordHash, seedKey, audit data, or files that are not PUBLIC + PRESENT.
import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as M from "../models/index.js";
import { maskContacts, maskBody, obfuscateEmail } from "../lib/mask.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const r = Router();
r.use((_req, res, next) => { res.set("Cache-Control", "public, max-age=300, stale-while-revalidate=600"); next(); });
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);
/** Only a PUBLIC, PRESENT asset has a public path. Held-back files (REVIEW/ARCHIVE) never do. */
const filePath = (a) => (a && a.visibility === "PUBLIC" && a.status === "PRESENT" ? `/files/${a.legacyPath}` : null);
const byOrder = { order: 1 };

r.get("/health", (_req, res) => { res.set("Cache-Control", "no-store"); res.json({ ok: true }); });

r.get("/profile", wrap(async (_req, res) => {
  const [p, areas, links, edu, exp] = await Promise.all([
    M.SiteProfile.findOne().populate("portrait logo").lean(),
    M.ResearchArea.find().sort(byOrder).lean(), M.ExternalProfile.find().sort(byOrder).lean(),
    M.Education.find().sort(byOrder).lean(), M.Experience.find().sort(byOrder).lean(),
  ]);
  if (!p) return res.status(404).json({ error: "Profile not seeded" });
  res.json({
    profile: { name: p.name, title: p.title, department: p.department, institute: p.institute, address: p.address, office: p.office, phone: p.phone,
      emailMasked: obfuscateEmail(p.email), intro: p.intro, labName: p.labName, labUrl: p.labUrl, portrait: filePath(p.portrait) },
    researchAreas: areas.map((a) => ({ title: a.title })),
    externalProfiles: links.map((l) => ({ label: l.label, url: l.url, kind: l.kind })),
    education: edu.map((e) => ({ degree: e.degree, institution: e.institution, institutionUrl: e.institutionUrl, location: e.location, yearsText: e.yearsText })),
    experience: exp.map((e) => ({ role: e.role, organisation: e.organisation, organisationUrl: e.organisationUrl, periodText: e.periodText })),
  });
}));

r.get("/news", wrap(async (_req, res) => {
  const rows = await M.NewsItem.find({ published: true }).lean();
  rows.sort((a, b) => (b.date ? +b.date : -Infinity) - (a.date ? +a.date : -Infinity) || a.sourceOrder - b.sourceOrder);
  res.json(rows.map((n) => ({ id: String(n._id), rawDate: n.rawDate, date: day(n.date), year: n.year, dateNote: n.dateNote ?? null, text: maskContacts(n.text), links: (n.links ?? []).filter((l) => !/^mailto:/i.test(l.url ?? "")), category: n.category })));
}));

r.get("/research", wrap(async (_req, res) => {
  const [projects, pubs, links] = await Promise.all([
    M.Project.find({ published: true }).sort(byOrder).lean(),
    M.Publication.find({ published: true }).populate("pdfAsset").sort({ year: -1, order: 1 }).lean(),
    M.ExternalProfile.find({ kind: { $in: ["DBLP", "GOOGLE_SCHOLAR", "SCOPUS", "IRINS"] } }).sort(byOrder).lean(),
  ]);
  res.json({
    projects: projects.map((p) => ({ code: p.code, title: p.title, url: p.url, subtitle: p.subtitle, agency: p.agency, durationText: p.durationText, fundingText: p.fundingText, status: p.status, statusNote: p.statusNote,
      people: (p.people ?? []).map((x) => ({ role: x.role, text: x.text, links: x.links })) })),
    publications: pubs.map((p) => ({ id: String(p._id), code: p.code, type: p.type, year: p.year, title: p.title, authors: p.authors, venue: p.venue, doi: p.doi, doiUrl: p.doiUrl,
      pdf: filePath(p.pdfAsset), pdfUnavailable: !filePath(p.pdfAsset) && !!p.pdfLegacyPath })),
    profiles: links.map((l) => ({ label: l.label, url: l.url })),
  });
}));

r.get("/courses", wrap(async (_req, res) => {
  const rows = await M.Course.find({ published: true }).sort({ year: -1, term: 1, code: 1 }).lean();
  res.json(rows.map((c) => ({ year: c.year, term: c.term, semester: c.semesterRaw, code: c.code, title: c.title, level: c.level, note: c.note })));
}));

r.get("/events", wrap(async (_req, res) => {
  const rows = await M.Event.find({ published: true }).sort({ year: -1, sourceOrder: 1 }).lean();
  res.json(rows.map((e) => ({ slug: e.slug, title: e.title, kind: e.kind, sponsor: e.sponsor, year: e.year, dateText: e.dateText, mode: e.mode, summary: e.summary ? maskContacts(e.summary) : null })));
}));

r.get("/events/:slug", wrap(async (req, res) => {
  const e = await M.Event.findOne({ slug: req.params.slug, published: true }).lean();
  if (!e) return res.status(404).json({ error: "Not found" });
  const [sections, links] = await Promise.all([
    M.EventSection.find({ event: e._id, archived: false }).sort(byOrder).lean(), M.EventLink.find({ event: e._id }).sort(byOrder).lean(),
  ]);
  res.json({ slug: e.slug, title: e.title, kind: e.kind, sponsor: e.sponsor, year: e.year, dateText: e.dateText, mode: e.mode,
    links: links.filter((l) => l.url && !/^mailto:/i.test(l.url)).map((l) => ({ label: l.label, url: l.url })),
    sections: sections.map((s) => ({ heading: s.heading, body: maskBody(s.body ?? "") })) });
}));

r.get("/team", wrap(async (_req, res) => {
  const rows = await M.TeamMember.find({ published: true }).populate("photo").sort(byOrder).lean();
  res.json(rows.map((m) => ({ id: String(m._id), category: m.category, role: m.role, honorific: m.honorific, name: m.name, profileUrl: m.profileUrl,
    // Photos only for the current team, and only if the asset itself is PUBLIC (held-back photos never leave the server).
    photo: m.category === "CURRENT" ? filePath(m.photo) : null,
    designation: m.designation, joinedText: m.joinedText, periodText: m.periodText, startYear: m.startYear, endYear: m.endYear, researchTopic: m.researchTopic,
    thesisTitle: m.thesisTitle, thesisDateText: m.thesisDateText, coSupervisors: m.coSupervisors ?? [], background: m.background, currentAffiliation: m.currentAffiliation, firstJob: m.firstJob, honours: m.honours ?? [] })));
}));

/** Files the static build must copy into out/files (PUBLIC + PRESENT only). */
r.get("/files-manifest", wrap(async (_req, res) => {
  const rows = await M.Asset.find({ visibility: "PUBLIC", status: "PRESENT" }).select("legacyPath fileName").lean();
  res.json(rows.map((a) => ({ legacyPath: a.legacyPath, fileName: a.fileName })));
}));

/** Old /johnjose/... URL -> new route or /files/ path. Kept as data for the college server or the static site. */
r.get("/redirects", (_req, res) => {
  const f = path.join(process.env.DATA_DIR ?? path.join(here, "..", "..", "data"), "redirects.json");
  res.json(JSON.parse(fs.readFileSync(f, "utf8")));
});

export default r;

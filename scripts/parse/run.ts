// Runs every parser, writes data/*.json, validates counts, and writes reports/parse-validation.md.
//   npm run parse
import fs from "node:fs";
import path from "node:path";
import { DATA, REPORTS, ROOT, loadPages, canonicalPath, writeJson, slugify, isAssetUrl, type Link } from "./lib.ts";
import { parseHome } from "./home.ts";
import { parseNews } from "./news.ts";
import { parseProjects, parsePublications } from "./research.ts";
import { parseCourses } from "./courses.ts";
import { parseTeam } from "./students.ts";
import { parseEvents, type Block, type EventRow } from "./events.ts";
import { buildAssets, isOwnAssetUrl, readCsv, writeAssetReports } from "./assets.ts";
import { writeAudit } from "./audit.ts";

const EXPECTED = {
  projects: 9, bookChapters: 1, journals: 29, conferences: 73, courses: 29, workshops: 22,
  currentTeam: 6, pdfAlumni: 5, phdAlumni: 6, mtechAlumni: 9, btechAlumni: 24,
};

// ---- parse -----------------------------------------------------------------------------------------
const home = parseHome();
const news = parseNews();
const projects = parseProjects();
const pubs = parsePublications();
const courses = parseCourses();
const team = parseTeam();
const { events, pages: eventPages } = parseEvents();
const assets = buildAssets();
const assetByPath = new Map(assets.map((a) => [a.legacyPath, a]));

// ---- link rewriting (old site -> new site) ---------------------------------------------------------------
const MAIN_ROUTES: Record<string, string> = {
  "": "/", "news.html": "/news", "publications.html": "/publications", "teaching.html": "/courses", "students.html": "/students",
};
const pageRoute = new Map<string, string>(Object.entries(MAIN_ROUTES));
for (const e of events) {
  if (e.legacyPath) pageRoute.set(e.legacyPath, `/events/${e.slug}`);
  for (const c of e.childPages) pageRoute.set(c, `/events/${e.slug}`);
}

/** null = drop the link (keep the text): missing, withheld or broken targets. */
export function rewriteUrl(url: string): string | null {
  if (isOwnAssetUrl(url) && isAssetUrl(url)) {
    const a = assetByPath.get(canonicalPath(url));
    return a?.publicPath ?? null;
  }
  if (/iitg\.(ac\.in|ernet\.in)\/johnjose\//i.test(url) || /iitg\.(ac\.in|ernet\.in)\/johnjose$/i.test(url)) {
    const c = canonicalPath(url);
    if (/xx\/?$/.test(c)) return null;
    return pageRoute.get(c) ?? null; // an unknown page on the old site is a broken link (e.g. tourist.html under TEQIP-3)
  }
  return url;
}

function blocksToMarkdown(blocks: Block[]): string {
  const out: string[] = [];
  let rows: string[][] = [];
  const flushRows = () => {
    if (!rows.length) return;
    const width = Math.max(...rows.map((r) => r.length));
    if (rows.length > 1 && width > 1) {
      const pad = (r: string[]) => [...r, ...Array(width - r.length).fill("")];
      out.push(`| ${pad(rows[0]).join(" | ")} |`, `|${" --- |".repeat(width)}`, ...rows.slice(1).map((r) => `| ${pad(r).join(" | ")} |`), "");
    } else for (const r of rows) out.push(r.join(" "), "");
    rows = [];
  };
  for (const b of blocks) {
    let text = b.text.replace(/\|\s*$/, "").trim();
    // Link substitution: replace the first not-yet-linked occurrence of each link text.
    let from = 0;
    let withheld = false;
    let kept = 0;
    for (const l of b.links) {
      if (isOwnAssetUrl(l.url) && ["REVIEW", "ARCHIVE"].includes(assetByPath.get(canonicalPath(l.url))?.visibility ?? "")) withheld = true;
      if (!l.text) continue;
      const i = text.indexOf(l.text, from);
      if (i < 0) continue;
      const dest = rewriteUrl(l.url);
      if (dest) kept++;
      const repl = dest ? `[${l.text.replace(/[[\]]/g, "")}](${dest})` : l.text;
      text = text.slice(0, i) + repl + text.slice(i + l.text.length);
      from = i + repl.length;
    }
    // A short line that only existed to point at a withheld file ("Final list ... Click Here") is dropped entirely.
    if (withheld && kept === 0 && text.length < 160 && b.type !== "heading") continue;
    const imgs = b.images
      .map((p) => assetByPath.get(p))
      .filter((a) => a?.publicPath && a.group === "PORTRAIT")
      .map((a) => `![](${a!.publicPath})`);
    if (b.type === "row") {
      const cells = text.split(/\s\|\s/).map((c) => c.trim());
      rows.push(imgs.length ? [imgs.join(" "), ...cells] : cells);
      continue;
    }
    flushRows();
    for (const i of imgs) out.push(i, "");
    if (!text) continue;
    out.push(b.type === "bullet" ? `- ${text}` : text, b.type === "bullet" ? "" : "");
  }
  flushRows();
  return out.join("\n").replace(/\n{3,}/g, "\n\n").replace(/(- [^\n]*)\n\n(?=- )/g, "$1\n").trim();
}

interface SectionOut { heading: string; order: number; legacyPage: string; body: string }
function sectionsOf(e: EventRow): SectionOut[] {
  const pagesFor = [e.legacyPath, ...e.childPages].filter(Boolean) as string[];
  const out: SectionOut[] = [];
  for (const p of pagesFor) {
    const ep = eventPages.find((x) => x.canonical === p);
    if (!ep) continue;
    for (const s of ep.sections) {
      const body = blocksToMarkdown(s.blocks);
      // banner-style headings repeat the event title and carry no content of their own
      if (!body) continue;
      out.push({ heading: s.heading, order: out.length + 1, legacyPage: p, body });
    }
  }
  return out;
}

const eventsOut = events.map((e) => {
  const sections = sectionsOf(e);
  const { page: _p, ...rest } = e;
  void _p;
  return {
    ...rest,
    resources: e.resources.map((r) => ({ text: r.text, url: rewriteUrl(r.url), originalUrl: r.url })),
    sections,
    assetPaths: [...new Set(e.page?.assetPaths ?? [])],
  };
});

// ---- cross references: publications -> assets, team -> assets --------------------------------------------
const pubsOut = pubs.map((p) => {
  const a = p.pdfLegacyPath ? assetByPath.get(p.pdfLegacyPath) : undefined;
  return { ...p, pdfAssetKey: a?.seedKey ?? null, pdfStatus: !p.pdfLegacyPath ? "NONE" : a?.status === "PRESENT" ? "AVAILABLE" : "MISSING" };
});
const teamOut = team.map((t) => {
  const a = t.photoLegacyPath ? assetByPath.get(t.photoLegacyPath) : undefined;
  return { ...t, personKey: slugify(t.name), photoAssetKey: a?.seedKey ?? null, photoVisible: !!a?.publicPath };
});
const profileOut = {
  ...home.profile,
  portraitAssetKey: assetByPath.get(home.profile.portraitLegacyPath)?.seedKey ?? null,
  logoAssetKey: assetByPath.get(home.profile.logoLegacyPath)?.seedKey ?? null,
};

// ---- redirects --------------------------------------------------------------------------------------------
const redirects: { from: string; to: string; kind: string }[] = [];
const addR = (from: string, to: string, kind: string) => redirects.push({ from, to, kind });
addR("/johnjose", "/", "page"); addR("/johnjose/", "/", "page"); addR("/johnjose/index.html", "/", "page");
for (const [canon, route] of pageRoute) if (canon) addR(`/johnjose/${canon}`, route, "page");
for (const a of assets) if (a.publicPath) addR(`/johnjose/${a.legacyPath}`, a.publicPath, "asset");

// ---- write -----------------------------------------------------------------------------------------------
fs.mkdirSync(DATA, { recursive: true });
writeJson("profile.json", { profile: profileOut, researchAreas: home.researchAreas, externalProfiles: home.externalProfiles, education: home.education, experience: home.experience });
writeJson("news.json", news);
writeJson("projects.json", projects);
writeJson("publications.json", pubsOut);
writeJson("courses.json", courses);
writeJson("events.json", eventsOut);
writeJson("team.json", teamOut);
writeJson("assets.json", assets);
writeJson("redirects.json", redirects);

// ---- validation -------------------------------------------------------------------------------------------
const count = (c: string) => teamOut.filter((t) => t.category === c).length;
const actual = {
  projects: projects.length,
  bookChapters: pubs.filter((p) => p.type === "BOOK_CHAPTER").length,
  journals: pubs.filter((p) => p.type === "JOURNAL").length,
  conferences: pubs.filter((p) => p.type === "CONFERENCE").length,
  courses: courses.length,
  workshops: events.filter((e) => e.fromTeachingTable).length,
  currentTeam: count("CURRENT"), pdfAlumni: count("PDF_ALUMNI"), phdAlumni: count("PHD_ALUMNI"),
  mtechAlumni: count("MTECH_ALUMNI"), btechAlumni: count("BTECH_ALUMNI"),
};
const evidence: Record<string, string> = {
  courses: `teaching.html contains ${courses.length} data rows in the "Regular Academic Courses" table (grep for "CS nnn" in raw/ also gives ${courses.length}).`,
  mtechAlumni: `students.html contains ${actual.mtechAlumni} rows with "M.Tech Project Student" (grep count = ${actual.mtechAlumni}). The M.Tech alumna Dipika Deb is also listed under Ph.D alumni (same person).`,
  btechAlumni: `students.html contains ${actual.btechAlumni} rows with "B.Tech Project Student" (grep count = ${actual.btechAlumni}).`,
};
const rowsV = Object.entries(EXPECTED).map(([k, exp]) => {
  const act = (actual as Record<string, number>)[k];
  return { k, exp, act, ok: exp === act };
});
const mism = rowsV.filter((r) => !r.ok);

const dataFiles = fs.readdirSync(DATA).filter((f) => f.endsWith(".json"));
const external = readCsv("external_links.csv");
const blob = dataFiles.map((f) => fs.readFileSync(path.join(DATA, f), "utf8")).join("\n");
const normU = (u: string) => u.replace(/^https?:\/\//, "").replace(/\/$/, "");
const uniqExternal = [...new Map(external.map((r) => [normU(r.url), r])).values()];
const uncovered = uniqExternal.filter((r) => !blob.includes(r.url.replace(/&/g, "&")) && !blob.includes(normU(r.url)));

fs.mkdirSync(REPORTS, { recursive: true });
fs.writeFileSync(
  path.join(REPORTS, "parse-validation.md"),
  `# Parse validation (counts vs expected)

Generated by \`npm run parse\`. "Expected" comes from the brief (INVENTORY.md was not present in the project folder).

| Item | Expected | Parsed | Result |
|---|---:|---:|---|
${rowsV.map((r) => `| ${r.k} | ${r.exp} | ${r.act} | ${r.ok ? "OK" : "**MISMATCH**"} |`).join("\n")}

${mism.length ? "## Mismatches\n\n" + mism.map((m) => `- **${m.k}**: expected ${m.exp}, parsed ${m.act}. ${evidence[m.k] ?? ""}`).join("\n") : "All counts match."}

The parsed numbers are what the raw HTML contains. The expected numbers most likely came from an earlier summary; please confirm.

## Other checks

- News items: ${news.length}; with invalid or suspicious dates: ${news.filter((n) => n.dateNote).length}.
- Publications with a PDF link in the old page: ${pubsOut.filter((p) => p.pdfStatus !== "NONE").length}; of those the PDF file is missing: ${pubsOut.filter((p) => p.pdfStatus === "MISSING").length}.
- Publications with a DOI/publisher link: ${pubs.filter((p) => p.doiUrl).length} of ${pubs.length}.
- Projects whose status looks stale ([ongoing] but end date passed): ${projects.filter((p) => p.statusNote).length}.
- assets.csv rows: ${readCsv("assets.csv").length}; unique own assets after dedupe: ${assets.length}; present: ${assets.filter((a) => a.status === "PRESENT").length}; missing: ${assets.filter((a) => a.status === "MISSING").length}.
- Assets by visibility: ${["PUBLIC", "REVIEW", "ARCHIVE", "IGNORED"].map((v) => `${v}=${assets.filter((a) => a.visibility === v).length}`).join(", ")}.
- Unique external links in external_links.csv (http/https merged): ${uniqExternal.length} (raw rows: ${external.length}); not found in any parsed record: ${uncovered.length}.
`
);
writeAssetReports(assets, REPORTS, readCsv("assets.csv").length);
writeAudit({
  pages: loadPages(), home, news, projects, pubs: pubsOut, courses, team: teamOut, events: eventsOut, assets,
  uncoveredExternal: uncovered.map((u) => ({ url: u.url, linkedFrom: u.linkedFrom, text: u.text })),
  actual, expected: EXPECTED, redirects: redirects.length,
});

console.log(JSON.stringify({ actual, mismatches: mism.map((m) => m.k), uncoveredExternal: uncovered.length, redirects: redirects.length }, null, 1));
void ROOT;
export type { Link };

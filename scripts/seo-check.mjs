// Offline SEO check of a static build:  node scripts/seo-check.mjs [dir=out] [expectedSiteRoot]
// Verifies per page: title 50-60, description 150-160, canonical/og:url under the site root, og/twitter tags, robots, one h1,
// JSON-LD (valid JSON, no empty values, known types, ISO dates, positions), and that no e-mail, phone number or held-back
// file name appears in any meta tag, JSON-LD or the sitemap. Also checks sitemap.xml, robots.txt, manifest.webmanifest.
import fs from "node:fs"; import path from "node:path";
const dir = path.resolve(process.argv[2] ?? "out"), root = (process.argv[3] ?? "").replace(/\/$/, "");
const assets = JSON.parse(fs.readFileSync("data/assets.json", "utf8"));
const held = assets.filter((a) => a.visibility !== "PUBLIC").map((a) => a.fileName).filter((n) => n.length > 5);
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, PHONE = /(?<![\w/.-])(\+91[\s-]?)?\d{10}(?!\w)|\(0361\)|0361[- ]\s?\d{6,7}/;
const TYPES = new Set(["Person", "WebSite", "CollegeOrUniversity", "Organization", "PostalAddress", "ContactPoint", "EducationalOccupationalCredential", "BreadcrumbList", "ListItem", "ItemList", "Course", "ScholarlyArticle", "Periodical", "CreativeWork", "PropertyValue", "ResearchProject", "Event", "Place", "VirtualLocation"]);
const problems = [], rows = [];
const bad = (p, m) => problems.push(`${p}: ${m}`);

const pages = [];
(function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) {
  const p = path.join(d, f.name);
  if (f.isDirectory()) { if (!["_next", "files", "johnjose", "TEQIP", "GIAN"].includes(f.name)) walk(p); }
  else if (f.name === "index.html" || (d === dir && f.name === "404.html")) pages.push(p);
} })(dir);

const attr = (h, re) => h.match(re)?.[1]?.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'");
function jsonWalk(v, where, pth = "$") {
  if (v === null || v === "" || (Array.isArray(v) && !v.length) || (v && typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length)) bad(where, `empty value at ${pth}`);
  if (Array.isArray(v)) v.forEach((x, i) => jsonWalk(x, where, `${pth}[${i}]`));
  else if (v && typeof v === "object") {
    if (v["@type"] && !TYPES.has(v["@type"])) bad(where, `unexpected @type ${v["@type"]} at ${pth}`);
    for (const [k, x] of Object.entries(v)) {
      if (/date/i.test(k) && typeof x === "string" && !/^\d{4}(-\d{2}-\d{2})?$/.test(x)) bad(where, `${k}="${x}" is not an ISO date`);
      if (k === "position" && typeof x !== "number") bad(where, "position not a number");
      jsonWalk(x, where, `${pth}.${k}`);
    }
  }
}
for (const f of pages) {
  const rel = path.relative(dir, f).replace(/\\/g, "/"), h = fs.readFileSync(f, "utf8"), is404 = rel === "404.html" || rel === "404/index.html";
  const title = attr(h, /<title>([^<]*)<\/title>/) ?? "", desc = attr(h, /<meta name="description" content="([^"]*)"/) ?? "";
  const canon = attr(h, /<link rel="canonical" href="([^"]*)"/), ogu = attr(h, /<meta property="og:url" content="([^"]*)"/);
  const robots = attr(h, /<meta name="robots" content="([^"]*)"/), h1 = (h.match(/<h1[ >]/g) ?? []).length;
  const heads = [...h.matchAll(/<h([1-6])[ >]/g)].map((m) => +m[1]);
  const metaBlob = [...h.matchAll(/<meta[^>]*>|<link rel="canonical"[^>]*>/g)].map((m) => m[0]).join("\n");
  const ld = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  rows.push({ page: "/" + rel.replace(/index\.html$/, ""), title: title.length, desc: desc.length, robots: robots ?? "-", h1, ld: ld.length });
  if (!is404 && (title.length < 50 || title.length > 60)) bad(rel, `title length ${title.length}: "${title}"`);
  if (!is404 && (desc.length < 150 || desc.length > 160)) bad(rel, `description length ${desc.length}`);
  if (!/ \| John Jose, IIT Guwahati$/.test(title)) bad(rel, `title pattern: "${title}"`);
  if (h1 !== 1) bad(rel, `${h1} <h1>`);
  heads.forEach((l, i) => { if (i && l > heads[i - 1] + 1) bad(rel, `heading level skips h${heads[i - 1]} -> h${l}`); });
  if (is404) { if (!/noindex/.test(robots ?? "")) bad(rel, "404 not noindex"); }
  else {
    if (!canon || (root && !canon.startsWith(root + "/")) || !canon.endsWith("/")) bad(rel, `canonical ${canon}`);
    if (ogu !== canon) bad(rel, `og:url ${ogu} != canonical ${canon}`);
    for (const t of ["og:title", "og:description", "og:site_name", "og:locale", "og:type", "og:image"]) if (!attr(h, new RegExp(`<meta property="${t}" content="([^"]*)"`))) bad(rel, `missing ${t}`);
    if (attr(h, /<meta property="og:locale" content="([^"]*)"/) !== "en_IN") bad(rel, "og:locale");
    if (!/summary_large_image/.test(h)) bad(rel, "twitter card");
    const img = attr(h, /<meta property="og:image" content="([^"]*)"/); if (root && !img?.startsWith(root + "/")) bad(rel, `og:image ${img}`);
    if (img && root) { const local = path.join(dir, img.slice(root.length)); if (!fs.existsSync(local)) bad(rel, `og:image file missing in build: ${img.slice(root.length)}`); }
    if (rel.startsWith("events/") && rel !== "events/index.html" && !/og:type" content="article"/.test(h)) bad(rel, "event og:type not article");
    if (!ld.length) bad(rel, "no JSON-LD"); if (ld.length > 1) bad(rel, "more than one JSON-LD script");
    if (rel !== "index.html" && !ld.join("").includes("BreadcrumbList")) bad(rel, "no BreadcrumbList");
  }
  for (const s of ld) { try { jsonWalk(JSON.parse(s), rel + " JSON-LD"); } catch (e) { bad(rel, "JSON-LD parse: " + e.message); } }
  const scan = metaBlob + "\n" + ld.join("\n");
  if (EMAIL.test(scan)) bad(rel, "e-mail address in meta/JSON-LD"); if (PHONE.test(scan)) bad(rel, "phone number in meta/JSON-LD");
  for (const n of held) if (scan.includes(n)) bad(rel, `held-back file name in meta/JSON-LD: ${n}`);
  const external = [...h.matchAll(/(?:src|href)="(https?:\/\/[^"]+)"/g)].map((m) => m[1]).filter((u) => /fonts\.g|gstatic|googletagmanager|google-analytics|cdn\./.test(u));
  if (external.length) bad(rel, `third-party resources: ${external.slice(0, 2)}`);
}
const sm = fs.existsSync(path.join(dir, "sitemap.xml")) ? fs.readFileSync(path.join(dir, "sitemap.xml"), "utf8") : null;
if (!sm) bad("sitemap.xml", "missing"); else {
  const urls = [...sm.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  if (root && urls.some((u) => !u.startsWith(root + "/"))) bad("sitemap.xml", "URL outside site root");
  if (EMAIL.test(sm) || PHONE.test(sm)) bad("sitemap.xml", "contact detail"); for (const n of held) if (sm.includes(n)) bad("sitemap.xml", "held-back file " + n);
  if (urls.some((u) => /\.html?$|404/.test(u))) bad("sitemap.xml", "redirect/404 page listed");
  console.log(`sitemap.xml: ${urls.length} URLs`);
}
for (const f of ["robots.txt", "manifest.webmanifest"]) if (!fs.existsSync(path.join(dir, f))) bad(f, "missing");
console.table(rows.sort((a, b) => a.page.localeCompare(b.page)));
console.log(problems.length ? `PROBLEMS (${problems.length}):\n` + problems.join("\n") : "ALL CHECKS PASSED");
process.exitCode = problems.length ? 1 : 0;

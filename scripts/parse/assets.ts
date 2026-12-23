// Asset index: dedupe assets.csv, match downloaded files, classify, decide visibility.
// -> data/assets.json, reports/assets-private-review.md, reports/assets-archive-candidates.md
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ROOT, canonicalPath, loadPages, isAssetUrl } from "./lib.ts";

export type AssetVisibility = "PUBLIC" | "REVIEW" | "ARCHIVE" | "IGNORED";
export type AssetGroup =
  | "PUBLICATION_PDF" | "BROCHURE" | "SLIDES" | "PROGRAMME" | "PORTRAIT" | "LOGO" | "CV"
  | "FORM" | "PARTICIPANT_LIST" | "CERTIFICATE" | "TOURISM" | "LOGISTICS" | "ICON" | "PLACEHOLDER" | "OTHER";

export interface AssetRow {
  seedKey: string;
  legacyPath: string; // canonical path under /johnjose/, decoded
  fileName: string;
  ext: string;
  group: AssetGroup;
  visibility: AssetVisibility;
  reviewReason: string | null;
  status: "PRESENT" | "MISSING";
  ambiguousFile: boolean; // two different legacy paths share this basename, so assets/<name> may be the other one
  bytes: number | null;
  sha256: string | null;
  duplicateOf: string | null; // legacyPath of an identical file (same sha256)
  publicPath: string | null; // /files/<legacyPath> when published
  sourceUrls: string[];
  linkedFrom: string[]; // canonical pages that reference it
  linkTexts: string[];
}

const ASSETS_DIR = path.join(ROOT, "assets");

function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let cur: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { cur.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      cur.push(cell); cell = "";
      if (cur.some(Boolean)) rows.push(cur);
      cur = [];
    } else cell += c;
  }
  if (cell || cur.length) { cur.push(cell); rows.push(cur); }
  const [head, ...rest] = rows;
  return rest.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

export function readCsv(file: string) {
  return parseCsv(fs.readFileSync(path.join(ROOT, file), "utf8"));
}

/** Only files hosted under www.iitg.ac.in/johnjose/ are this site's own assets. */
export function isOwnAssetUrl(u: string): boolean {
  try {
    const x = new URL(u);
    return /(^|\.)iitg\.(ac\.in|ernet\.in)$/i.test(x.hostname) && /^\/johnjose\//i.test(x.pathname);
  } catch {
    return false;
  }
}

const REVIEW_RULES: [RegExp, AssetGroup, string][] = [
  [/certificate/i, "CERTIFICATE", "Certificate / attendee list: names of participants"],
  [/GIAN_DD_Details|GIAN_marklist/i, "PARTICIPANT_LIST", "Participant list or marks: personal data of named individuals"],
  [/(^|[_/ -])(final[_ ]?(confirmed[_ ]?)?list|list[_ ]final|confirmed[_ ]?list|confirmation[_ ]?list|ConfirmationList|ISEA_List_|List_R\d|final_(non-)?teqip_display|Application_Final)/i, "PARTICIPANT_LIST", "Candidate / participant list: names of private individuals"],
  [/Endorsement|_EF\.|_AF\.|-Form\.|_Form\./i, "FORM", "Administrative form (NOC / application / endorsement)"],
  [/bus-timings-2010/i, "LOGISTICS", "Outdated (2010) campus bus timetable; administrative record"],
];

const ARCHIVE_RULES: [RegExp, AssetGroup, string][] = [
  [/Leisure_images\//i, "TOURISM", "Guwahati / campus tourism photo: not portfolio content"],
  [/HotelList|GuestHouseList/i, "LOGISTICS", "Event-specific accommodation list: logistics for a past event"],
  [/(^|\/)map\.jpg$/i, "LOGISTICS", "Campus map belonging to the institute site"],
];

export function classify(legacyPath: string, linkTexts: string[]): { group: AssetGroup; visibility: AssetVisibility; reason: string | null } {
  const name = legacyPath.split("/").pop()!;
  if (/^new\.gif$/i.test(name)) return { group: "ICON", visibility: "IGNORED", reason: 'Decorative "NEW" badge; not carried over' };
  if (/(^|\/)xx(\.\w+)?$/i.test(legacyPath)) return { group: "PLACEHOLDER", visibility: "IGNORED", reason: 'Broken "xx" placeholder reference in the old page' };
  for (const [re, g, why] of ARCHIVE_RULES) if (re.test(legacyPath)) return { group: g, visibility: "ARCHIVE", reason: why };
  for (const [re, g, why] of REVIEW_RULES) if (re.test(legacyPath)) return { group: g, visibility: "REVIEW", reason: why };
  const text = linkTexts.join(" | ");
  if (/\b(final list|list of (confirmed|attendees|candidates|participants|external|internal)|confirmed list|attendees)\b/i.test(text))
    return { group: "PARTICIPANT_LIST", visibility: "REVIEW", reason: `Link text suggests a participant list ("${linkTexts[0]}")` };
  if (/^Publications\//i.test(legacyPath)) return { group: "PUBLICATION_PDF", visibility: "PUBLIC", reason: null };
  if (/logo/i.test(name)) return { group: "LOGO", visibility: "PUBLIC", reason: null };
  if (/^(Images|ISEA_AHS\/Images)\//i.test(legacyPath) || /^(John_\d+|iit_logo)\./i.test(name) || /(cilardo|maurizio|Davide_Patti|prabhat|Mau|gian|johnjose|Amit)\.(jpe?g|png)$/i.test(name))
    return { group: "PORTRAIT", visibility: "PUBLIC", reason: null };
  if (/short_?profile|CV/i.test(name)) return { group: "CV", visibility: "PUBLIC", reason: null };
  if (/program/i.test(name)) return { group: "PROGRAMME", visibility: "PUBLIC", reason: null };
  if (/brochure|flyer|ISEA_|IEEE_CU|digital_vlsi|JohnJose_\d+|INAE_TARE|Workshop_SPARC/i.test(name) || /^Brochures\//i.test(legacyPath))
    return { group: "BROCHURE", visibility: "PUBLIC", reason: null };
  if (/\.pdf$/i.test(name)) return { group: "SLIDES", visibility: "PUBLIC", reason: null };
  return { group: "OTHER", visibility: "PUBLIC", reason: null };
}

export function buildAssets(): AssetRow[] {
  const downloaded = new Map<string, string>(); // basename -> file
  for (const f of fs.existsSync(ASSETS_DIR) ? fs.readdirSync(ASSETS_DIR) : []) downloaded.set(f, path.join(ASSETS_DIR, f));

  const idx = new Map<string, { urls: Set<string>; from: Set<string>; texts: Set<string> }>();
  const add = (url: string, from: string, text?: string) => {
    if (!isOwnAssetUrl(url) || !isAssetUrl(url)) return;
    const key = canonicalPath(url);
    const e = idx.get(key) ?? { urls: new Set(), from: new Set(), texts: new Set() };
    e.urls.add(url);
    if (from) e.from.add(from);
    if (text && text !== "(img)") e.texts.add(text);
    idx.set(key, e);
  };
  for (const r of readCsv("assets.csv")) add(r.url, canonicalPath(r.linkedFrom), r.text);
  // Anything referenced by a page body that assets.csv may have missed (e.g. images wrapped in links).
  for (const p of loadPages()) {
    p.$("a[href]").each((_, a) => add(new URL(p.$(a).attr("href")!.replace(/"+$/, ""), p.url).toString(), p.canonical, p.$(a).text().trim()));
    p.$("img[src]").each((_, i) => add(new URL(p.$(i).attr("src")!.replace(/"+$/, ""), p.url).toString(), p.canonical));
  }

  const baseCount = new Map<string, number>();
  for (const k of idx.keys()) baseCount.set(k.split("/").pop()!.toLowerCase(), (baseCount.get(k.split("/").pop()!.toLowerCase()) ?? 0) + 1);

  const rows: AssetRow[] = [];
  for (const [legacyPath, e] of [...idx.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const fileName = legacyPath.split("/").pop()!;
    const file = downloaded.get(fileName);
    const texts = [...e.texts];
    const { group, visibility, reason } = classify(legacyPath, texts);
    const ambiguous = (baseCount.get(fileName.toLowerCase()) ?? 0) > 1 && visibility !== "IGNORED";
    let bytes: number | null = null, sha: string | null = null;
    if (file) {
      const buf = fs.readFileSync(file);
      bytes = buf.length;
      sha = crypto.createHash("sha256").update(buf).digest("hex");
    }
    let vis = visibility;
    let why = reason;
    if (ambiguous && vis === "PUBLIC" && group === "PORTRAIT") {
      vis = "REVIEW";
      why = "Two different source files share this name (assets/ keeps only one); may show the wrong person. Re-download from the live site before publishing.";
    }
    rows.push({
      seedKey: `asset-${legacyPath}`,
      legacyPath,
      fileName,
      ext: path.extname(fileName).slice(1).toLowerCase(),
      group,
      visibility: vis,
      reviewReason: why,
      status: file ? "PRESENT" : "MISSING",
      ambiguousFile: ambiguous,
      bytes,
      sha256: sha,
      duplicateOf: null,
      publicPath: null,
      sourceUrls: [...e.urls].sort(),
      linkedFrom: [...e.from].sort(),
      linkTexts: texts,
    });
  }

  // Identical content under different names / folders
  const seen = new Map<string, string>();
  for (const r of rows) {
    if (!r.sha256) continue;
    const prior = seen.get(r.sha256);
    if (prior && prior !== r.legacyPath && !r.ambiguousFile) r.duplicateOf = prior;
    else seen.set(r.sha256, r.legacyPath);
  }
  for (const r of rows) if (r.visibility === "PUBLIC" && r.status === "PRESENT") r.publicPath = `/files/${r.legacyPath}`;
  return rows;
}

export function writeAssetReports(rows: AssetRow[], reportsDir: string, totalCsvRows: number) {
  fs.mkdirSync(reportsDir, { recursive: true });
  const lines = (r: AssetRow) =>
    `| \`${r.legacyPath}\` | ${r.group} | ${r.status} | ${r.reviewReason ?? ""} | ${r.linkedFrom.join(", ")} |`;

  const review = rows.filter((r) => r.visibility === "REVIEW");
  fs.writeFileSync(
    path.join(reportsDir, "assets-private-review.md"),
    `# Files NOT published by default: owner review needed

These files look like private or administrative records (participant lists, certificates, marks, forms, outdated logistics),
or have a file-identity problem. The importer marks them \`REVIEW\`: they are **not** copied to \`public/files/\`,
no public page links to them, and the old URLs are **not** redirected.
Nothing was deleted: the originals are still in \`assets/\`.

To publish one, the OWNER sets its visibility to \`PUBLIC\` in the admin panel (Assets) and runs the asset sync
(\`npm run assets:sync\`). Editors cannot change visibility.

${review.length} files:

| Legacy path | Group | File downloaded? | Why flagged | Linked from |
|---|---|---|---|---|
${review.map(lines).join("\n")}

Reviewed by opening the first lines of the downloaded PDFs: all participant lists contain names of private individuals
(shortlists, confirmed candidates, attendee/certificate lists, GIAN participant list with application numbers and gender/category).
\`Endorsement_Form.pdf\` is a blank NOC template with no personal data but is administrative, so it is held for your decision.
`
  );

  const arch = rows.filter((r) => r.visibility === "ARCHIVE");
  fs.writeFileSync(
    path.join(reportsDir, "assets-archive-candidates.md"),
    `# Tourism / campus / logistics files: proposed to be archived, not published

These are not portfolio content. Proposal: **omit from the public site**, keep the originals in \`assets/\` (nothing deleted).
The page \`GIAN/tourist.html\` (the page that shows most of these photos) is kept in the database as an *archived* sub-page
of the GIAN 2017 event and is not rendered publicly.

${arch.length} files:

| Legacy path | Group | File downloaded? | Reason | Linked from |
|---|---|---|---|---|
${arch.map(lines).join("\n")}
`
  );

  const missing = rows.filter((r) => r.status === "MISSING" && r.visibility !== "IGNORED");
  fs.writeFileSync(
    path.join(reportsDir, "assets-missing.md"),
    `# Assets referenced by the old pages but not downloaded (404 / failed)

Recorded as \`MISSING\`. Public pages show the entry without a download link (publication PDFs show "PDF unavailable").
If the owner has the original files, upload them in the admin panel and the link appears automatically.

${missing.length} files (of ${rows.length} unique; assets.csv had ${totalCsvRows} rows before dedupe):

| Legacy path | Group | Linked from |
|---|---|---|
${missing.map((r) => `| \`${r.legacyPath}\` | ${r.group} | ${r.linkedFrom.join(", ")} |`).join("\n")}
`
  );
}

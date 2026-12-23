// Maps an old-format asset record (from data/assets.json or an un-migrated Mongo document) to the simplified Asset model.
// Used by the seed and by scripts/migrate-assets.js so both give identical results.
const IMAGE = new Set(["jpg", "jpeg", "png", "gif", "jfif", "webp", "svg"]);
const GROUP = { PUBLICATION_PDF: "publications", BROCHURE: "events", PROGRAMME: "events", SLIDES: "events", PARTICIPANT_LIST: "events", FORM: "events", CERTIFICATE: "events", LOGISTICS: "events", TOURISM: "events", PORTRAIT: "people", CV: "site", LOGO: "site", ICON: "site", PLACEHOLDER: "site" };

export const kindOf = (ext) => (String(ext).toLowerCase() === "pdf" ? "pdf" : IMAGE.has(String(ext).toLowerCase()) ? "image" : "other");
export const titleOf = (fileName) => String(fileName).replace(/\.[A-Za-z0-9]{2,5}$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim() || String(fileName);

/** `a` has: legacyPath, fileName, ext, group, visibility, status, reviewReason, ambiguousFile. */
export function mapAsset(a) {
  const isPublic = a.visibility === "PUBLIC" && a.status === "PRESENT";
  const notes = [];
  if (a.status === "MISSING") notes.push("File was not available when the old site was scraped; upload it and set Public.");
  if (a.ambiguousFile) notes.push("Two different source files shared this name; hidden until the correct one is confirmed.");
  if (a.visibility !== "PUBLIC" && a.reviewReason) notes.push(a.reviewReason);
  if (a.visibility !== "PUBLIC" && !a.reviewReason) notes.push(`Held back (${String(a.visibility).toLowerCase()}).`);
  return {
    title: titleOf(a.fileName), url: `/files/${a.legacyPath}`, kind: kindOf(a.ext),
    group: GROUP[a.group] ?? "other", isPublic, note: notes.join(" ") || undefined,
  };
}

// Copies the PUBLIC + present files from assets/ into public/files/<legacyPath>, so `npm run build` puts them in out/files.
// The list comes from the backend (so the owner's visibility changes in /admin apply); without a reachable API it
// falls back to data/assets.json. REVIEW / ARCHIVE files are never copied.
import fs from "node:fs"; import path from "node:path";
for (const f of [".env", ".env.local", ".env.production"]) { try { process.loadEnvFile(f); } catch { /* optional */ } }
const root = process.cwd(), src = path.join(root, "assets"), out = path.join(root, "public", "files");
const api = (process.env.NEXT_PUBLIC_API_URL ?? process.env.API_URL ?? "").replace(/\/$/, "");
let rows, from = "data/assets.json";
try {
  if (!api) throw new Error("no API url");
  rows = await (await fetch(`${api}/api/files-manifest`, { signal: AbortSignal.timeout(10000) })).json(); from = `${api}/api/files-manifest`;
} catch {
  rows = JSON.parse(fs.readFileSync(path.join(root, "data", "assets.json"), "utf8")).filter((a) => a.visibility === "PUBLIC" && a.status === "PRESENT");
}
fs.rmSync(out, { recursive: true, force: true });
let n = 0, missing = 0;
for (const a of rows) {
  const f = path.join(src, a.fileName);
  if (!fs.existsSync(f)) { missing++; continue; }
  const to = path.join(out, a.legacyPath);
  fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(f, to); n++;
}
console.log(`copied ${n} public files to public/files (${missing} listed but not on disk) — list from ${from}`);

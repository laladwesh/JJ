// Tiny static server for checking out/ locally (honours NEXT_PUBLIC_BASE_PATH):  npm run serve
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
for (const f of [".env", ".env.local", ".env.production"]) { try { process.loadEnvFile(f); } catch { /* optional */ } }
const out = path.join(process.cwd(), process.env.BUILD_DIR || "out"), base = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/$/, ""), port = Number(process.env.PORT ?? 3000);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".pdf": "application/pdf", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".gif": "image/gif", ".txt": "text/plain", ".ico": "image/x-icon" };
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (base) { if (!p.startsWith(base)) { res.writeHead(404); return res.end("Not under base path"); } p = p.slice(base.length) || "/"; }
  let f = path.join(out, path.normalize(p));
  if (!f.startsWith(out)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!fs.existsSync(f)) { res.writeHead(404, { "content-type": types[".html"] }); return res.end(fs.existsSync(path.join(out, "404.html")) ? fs.readFileSync(path.join(out, "404.html")) : "Not found"); }
  res.writeHead(200, { "content-type": types[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(res);
}).listen(port, () => console.log(`serving out/ at http://localhost:${port}${base}/`));

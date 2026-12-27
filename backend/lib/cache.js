// Tiny in-memory response cache for the public, read-only GET API (one per process).
//  - Repeated visitors are answered from memory: MongoDB is hit at most once per endpoint per TTL.
//  - The key is the URL path only, so random "?x=1" query strings cannot be used to fill the cache.
//  - Only 200 responses are stored, at most MAX entries. CORS headers are never stored: they are set per request.
//  - clearCache() is called after every admin create, edit or delete, so edits show up straight away.
import crypto from "node:crypto";

const TTL_MS = Math.max(0, Number(process.env.CACHE_TTL_SECONDS ?? 60)) * 1000;
const MAX = 200;
const store = new Map(); // path -> { body, etag, cacheControl, exp }

export const clearCache = () => store.clear();
export const cacheStats = () => ({ entries: store.size, ttlSeconds: TTL_MS / 1000 });

export function responseCache(req, res, next) {
  if (req.method !== "GET" || TTL_MS === 0 || req.path === "/health") return next();
  const key = req.path;
  const hit = store.get(key);
  if (hit && hit.exp > Date.now()) {
    res.set({ "X-Cache": "HIT", ETag: hit.etag, "Cache-Control": hit.cacheControl });
    if (req.headers["if-none-match"] === hit.etag) return res.status(304).end();
    return res.type("application/json").send(hit.body);
  }
  res.set("X-Cache", "MISS");
  const json = res.json.bind(res);
  res.json = (obj) => {
    const body = JSON.stringify(obj);
    const etag = `W/"${crypto.createHash("sha1").update(body).digest("base64url").slice(0, 27)}"`;
    if (res.statusCode === 200) {
      if (store.size >= MAX) store.delete(store.keys().next().value); // drop the oldest
      store.set(key, { body, etag, cacheControl: res.getHeader("Cache-Control") ?? "public, max-age=60", exp: Date.now() + TTL_MS });
      res.set("ETag", etag);
      if (req.headers["if-none-match"] === etag) return res.status(304).end();
      return res.type("application/json").send(body);
    }
    return json(obj);
  };
  next();
}

// Offline check of the whole backend against a throwaway in-memory MongoDB (no Atlas needed, no secrets):
//   npm run test:local            seed twice, check idempotence, check the public API, then exit
//   npm run test:local -- --keep  same, then leave API + /admin running on :4000 with the seeded data
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import assert from "node:assert/strict";

const ORIGIN = (process.env.FRONTEND_ORIGIN ?? "http://localhost:3000").split(",")[0].trim();
const keep = process.argv.includes("--keep");
const mongod = await MongoMemoryServer.create();
Object.assign(process.env, {
  MONGODB_URI: mongod.getUri("johnjose"), JWT_SECRET: "test-jwt-secret-" + Math.random(), SESSION_SECRET: "test-session-secret-" + Math.random() + "-xxxxxxxxxxxx",
  FRONTEND_ORIGIN: process.env.FRONTEND_ORIGIN ?? ORIGIN, ADMIN_EMAIL: "owner@localhost.test", ADMIN_PASSWORD: "Local-Test-Only-1", NODE_ENV: "development", RATE_LIMIT_PER_MIN: "150", CACHE_TTL_SECONDS: "60",
});
const { createApp } = await import("../server.js");
const { seed } = await import("../seed.js");
const M = await import("../models/index.js");
const app = await createApp();
await Promise.all(Object.values(M.ALL).map((m) => m.syncIndexes()));

const first = await seed();
const n1 = Object.values(first.created).reduce((a, b) => a + b, 0);
const second = await seed();
const n2 = Object.values(second.created).reduce((a, b) => a + b, 0);
console.log("first seed created", n1, "documents:", JSON.stringify(first.created));
console.log("second seed created", n2, "documents");
assert.ok(n1 > 500); assert.equal(n2, 0, "seed is not idempotent");

const server = app.listen(Number(process.env.PORT ?? 4000));
const base = `http://localhost:${server.address().port}`;
const get = async (p, h = {}) => { const r = await fetch(base + p, { headers: h }); return { r, j: r.headers.get("content-type")?.includes("json") ? await r.json() : null }; };

const prof = await get("/api/profile", { Origin: ORIGIN });
assert.equal(prof.r.status, 200);
assert.equal(prof.r.headers.get("access-control-allow-origin"), ORIGIN);
assert.ok(!JSON.stringify(prof.j).includes("@"), "raw e-mail leaked");
const evil = await get("/api/profile", { Origin: "http://evil.example" });
assert.equal(evil.r.headers.get("access-control-allow-origin"), null, "CORS open to other origins");
assert.match(prof.r.headers.get("cache-control"), /no-cache/);
const counts = {
  news: (await get("/api/news")).j.length, courses: (await get("/api/courses")).j.length, events: (await get("/api/events")).j.length,
  team: (await get("/api/team")).j.length, redirects: (await get("/api/redirects")).j.length,
};
const res = (await get("/api/research")).j;
const byType = (t) => res.publications.filter((p) => p.type === t).length;
Object.assign(counts, { projects: res.projects.length, journals: byType("JOURNAL"), conferences: byType("CONFERENCE"), chapters: byType("BOOK_CHAPTER") });
console.log("public API:", JSON.stringify(counts));
assert.deepEqual([counts.projects, counts.journals, counts.conferences, counts.chapters], [9, 29, 73, 1]);
// Held-back and missing files (isPublic: false) must never be reachable through the API.
const manifest = (await get("/api/files-manifest")).j;
const hidden = await M.Asset.find({ isPublic: false }).lean();
assert.ok(hidden.length > 0 && manifest.every((m) => !hidden.some((a) => a.url === m.url)), "non-public asset in manifest");
const everything = JSON.stringify([res, (await get("/api/news")).j, (await get("/api/team")).j, (await get("/api/profile")).j]);
assert.ok(hidden.every((a) => !everything.includes(a.url)), "held-back file link leaked into the API");
assert.ok(manifest.length === (await M.Asset.countDocuments({ isPublic: true, url: /^\/files\// })), "manifest count");
assert.equal((await get("/api/nope")).r.status, 404);
// Token login + audit
const bad = await fetch(base + "/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "owner@localhost.test", password: "wrong" }) });
assert.equal(bad.status, 401);
const ok = await (await fetch(base + "/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "owner@localhost.test", password: "Local-Test-Only-1" }) })).json();
assert.ok(ok.token);
assert.equal((await get("/api/auth/me", { Authorization: `Bearer ${ok.token}` })).r.status, 200);
assert.equal((await get("/api/auth/me")).r.status, 401);
assert.equal(await M.AuditLog.countDocuments({ action: "LOGIN" }), 1);
assert.equal((await fetch(base + "/admin/login")).status, 200);
// --- a record created without an order goes to the top of its own group; an explicit order is kept
{
  const { clearCache: cc } = await import("../lib/cache.js");
  const topBefore = await M.TeamMember.findOne({ category: "CURRENT" }).sort({ order: 1, _id: 1 }).lean();
  const nm = await M.TeamMember.create({ category: "CURRENT", role: "PHD", name: "Zed Newcomer" });
  assert.ok(nm.order < topBefore.order, "new team member should sort before the existing first one");
  cc(); const team = (await get("/api/team")).j;
  assert.equal(team.find((m) => m.category === "CURRENT").name, "Zed Newcomer");
  assert.equal(team.filter((m) => m.category !== "CURRENT")[0].name !== "Zed Newcomer", true, "must not leak into other groups");
  const keepOrder = await M.TeamMember.create({ category: "CURRENT", role: "PHD", name: "Explicit Order", order: 777 }); assert.equal(keepOrder.order, 777);
  const p0 = await M.Publication.findOne({ type: "JOURNAL", year: 2026 }).sort({ order: 1 }).lean();
  const np = await M.Publication.create({ code: "J99", type: "JOURNAL", year: 2026, title: "New Test Paper" }); assert.ok(np.order < p0.order);
  await nm.deleteOne(); await keepOrder.deleteOne(); await np.deleteOne(); cc();
  console.log("new records land at the top of their group; explicit order is kept");
}
// --- cache, compression, abuse limits
const { clearCache } = await import("../lib/cache.js"); clearCache();
const c1 = await fetch(base + "/api/news", { headers: { Origin: ORIGIN } }), c2 = await fetch(base + "/api/news", { headers: { Origin: ORIGIN } });
assert.equal(c1.headers.get("x-cache"), "MISS"); assert.equal(c2.headers.get("x-cache"), "HIT");
assert.equal(c2.headers.get("access-control-allow-origin"), ORIGIN, "CORS header must still be sent on a cache hit");
const etag = c2.headers.get("etag"); assert.ok(etag);
assert.equal((await fetch(base + "/api/news", { headers: { "if-none-match": etag } })).status, 304);
await fetch(base + "/api/news?x=1"); assert.equal((await fetch(base + "/api/news?x=2")).headers.get("x-cache"), "HIT", "query strings must not create new cache entries");
clearCache();
assert.equal((await fetch(base + "/api/news")).headers.get("x-cache"), "MISS", "clearCache did not empty the cache");
const gz = await fetch(base + "/api/research", { headers: { "accept-encoding": "gzip" } }); assert.equal(gz.headers.get("content-encoding"), "gzip");
let limited = 0; for (let i = 0; i < 200; i++) { if ((await fetch(base + "/api/courses")).status === 429) { limited++; break; } }
assert.ok(limited, "rate limit never kicked in");
console.log("cache HIT/304/clear, gzip and 429 rate limit all work");
console.log("all backend checks passed");

if (keep) { console.log(`API + admin running at ${base}  (owner@localhost.test / Local-Test-Only-1) — Ctrl+C to stop`); }
else { server.close(); await mongoose.disconnect(); await mongod.stop(); process.exit(0); }

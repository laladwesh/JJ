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
  FRONTEND_ORIGIN: process.env.FRONTEND_ORIGIN ?? ORIGIN, ADMIN_EMAIL: "owner@localhost.test", ADMIN_PASSWORD: "Local-Test-Only-1", NODE_ENV: "development",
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
assert.match(prof.r.headers.get("cache-control"), /public/);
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
console.log("all backend checks passed");

if (keep) { console.log(`API + admin running at ${base}  (owner@localhost.test / Local-Test-Only-1) — Ctrl+C to stop`); }
else { server.close(); await mongoose.disconnect(); await mongod.stop(); process.exit(0); }

// Express API + AdminJS. Deploy on Render (see ../README.md).
import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import rateLimit from "express-rate-limit";
import session from "express-session";
import MongoStore from "connect-mongo";
import mongoose from "mongoose";
import { connect } from "./lib/db.js";
import publicRoutes from "./routes/public.js";
import authRoutes from "./routes/auth.js";
import { buildAdmin } from "./admin.js";
import { startKeepalive } from "./keepalive.js";
import { responseCache } from "./lib/cache.js";

const need = ["MONGODB_URI", "JWT_SECRET", "SESSION_SECRET", "FRONTEND_ORIGIN"];
const missing = need.filter((k) => !process.env[k]);
if (missing.length) { console.error(`Missing environment variables: ${missing.join(", ")}`); process.exit(1); }

export async function createApp() {
  await connect();
  const app = express();
  app.set("trust proxy", Number(process.env.TRUST_PROXY ?? 1)); // number of reverse proxies in front (nginx = 1; Cloudflare + nginx = 2)
  app.disable("x-powered-by");
  app.use(compression()); // gzip the JSON and the admin assets: much smaller, much faster on slow links
  app.use(helmet({ contentSecurityPolicy: false })); // AdminJS ships inline scripts; the public API serves JSON only

  // CORS: only the configured frontend origin(s) may read the API from a browser.
  const allowed = process.env.FRONTEND_ORIGIN.split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
  const corsMw = cors({ origin: (o, cb) => cb(null, !o || allowed.includes(o)), methods: ["GET", "POST"], allowedHeaders: ["Content-Type", "Authorization"], maxAge: 600 });
  // Abuse limits (per client IP). Reads are cheap because they come from the cache, so the ceiling is generous for people and low for bots.
  const perMinute = Number(process.env.RATE_LIMIT_PER_MIN ?? 240);
  const apiLimiter = rateLimit({ windowMs: 60 * 1000, limit: perMinute, standardHeaders: true, legacyHeaders: false, message: { error: "Too many requests, please slow down." } });
  app.use("/admin/login", rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, skip: (req) => req.method !== "POST", standardHeaders: true, legacyHeaders: false }));
  app.use("/api", corsMw, apiLimiter, express.json({ limit: "100kb" }));
  app.use("/api/auth", authRoutes);
  app.use("/api", responseCache, publicRoutes);
  app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));

  const { admin, router } = await buildAdmin({
    store: MongoStore.create({ client: mongoose.connection.getClient(), collectionName: "adminSessions", ttl: 8 * 3600 }),
    secret: process.env.SESSION_SECRET, resave: false, saveUninitialized: false, name: "adminjs.sid",
    cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 8 * 3600 * 1000 },
  });
  app.use(admin.options.rootPath, router);
  app.get("/", (_req, res) => res.redirect("/admin"));
  app.use((err, _req, res, _next) => { console.error(err.message); res.status(500).json({ error: "Server error" }); });
  return app;
}

if (import.meta.url === new URL(`file://${process.argv[1].replace(/\\/g, "/")}`).href || process.argv[1]?.endsWith("server.js")) {
  const app = await createApp();
  const port = Number(process.env.PORT ?? 4000);
  const server = app.listen(port, () => { console.log(`API + admin listening on :${port}`); startKeepalive(); });
  // Slow-client (slowloris) protection: do not let a connection hold a worker while it trickles bytes.
  server.headersTimeout = 20_000; server.requestTimeout = 30_000; server.keepAliveTimeout = 65_000;
}

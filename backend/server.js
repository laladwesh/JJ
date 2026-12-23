// Express API + AdminJS. Deploy on Render (see ../README.md).
import express from "express";
import cors from "cors";
import helmet from "helmet";
import session from "express-session";
import MongoStore from "connect-mongo";
import mongoose from "mongoose";
import { connect } from "./lib/db.js";
import publicRoutes from "./routes/public.js";
import authRoutes from "./routes/auth.js";
import { buildAdmin } from "./admin.js";
import { startKeepalive } from "./keepalive.js";

const need = ["MONGODB_URI", "JWT_SECRET", "SESSION_SECRET", "FRONTEND_ORIGIN"];
const missing = need.filter((k) => !process.env[k]);
if (missing.length) { console.error(`Missing environment variables: ${missing.join(", ")}`); process.exit(1); }

export async function createApp() {
  await connect();
  const app = express();
  app.set("trust proxy", 1); // Render terminates TLS in front of us
  app.disable("x-powered-by");
  app.use(helmet({ contentSecurityPolicy: false })); // AdminJS ships inline scripts; the public API serves JSON only

  // CORS: only the configured frontend origin(s) may read the API from a browser.
  const allowed = process.env.FRONTEND_ORIGIN.split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
  const corsMw = cors({ origin: (o, cb) => cb(null, !o || allowed.includes(o)), methods: ["GET", "POST"], allowedHeaders: ["Content-Type", "Authorization"], maxAge: 600 });
  app.use("/api", corsMw, express.json({ limit: "100kb" }));
  app.use("/api/auth", authRoutes);
  app.use("/api", publicRoutes);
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
  app.listen(port, () => { console.log(`API + admin listening on :${port}`); startKeepalive(); });
}

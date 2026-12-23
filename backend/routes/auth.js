// Token login for API clients: POST /api/auth/login -> { token }; send it as `Authorization: Bearer <token>`.
// (AdminJS at /admin has its own first-party session; see admin.js.)
import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { User, AuditLog } from "../models/index.js";

const r = Router();
r.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false }));

export function sign(u) {
  return jwt.sign({ sub: String(u._id), role: u.role, email: u.email }, process.env.JWT_SECRET, { expiresIn: "8h" });
}
export function requireAuth(roles) {
  return (req, res, next) => {
    const m = /^Bearer (.+)$/.exec(req.get("authorization") ?? "");
    try {
      const claims = jwt.verify(m?.[1] ?? "", process.env.JWT_SECRET);
      if (roles && !roles.includes(claims.role)) return res.status(403).json({ error: "Forbidden" });
      req.user = claims; next();
    } catch { res.status(401).json({ error: "Unauthorized" }); }
  };
}

r.post("/login", async (req, res, next) => {
  try {
    const email = String(req.body?.email ?? "").toLowerCase().trim(), password = String(req.body?.password ?? "");
    const u = await User.findOne({ email });
    if (!u || !u.active || !(await bcrypt.compare(password, u.passwordHash))) return res.status(401).json({ error: "Invalid credentials" });
    await AuditLog.create({ user: u._id, userEmail: u.email, action: "LOGIN", resource: "User", recordId: String(u._id) });
    res.json({ token: sign(u), user: { email: u.email, name: u.name, role: u.role } });
  } catch (e) { next(e); }
});
r.get("/me", requireAuth(), (req, res) => res.json({ email: req.user.email, role: req.user.role }));
export default r;

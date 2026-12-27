// AdminJS panel at /admin. Roles: OWNER (everything) and EDITOR (content only).
// Every create / update / delete, and every login, is written to AuditLog.
import path from "node:path";
import { fileURLToPath } from "node:url";
import AdminJS, { ComponentLoader } from "adminjs";
import AdminJSExpress from "@adminjs/express";
import * as AdminMongoose from "@adminjs/mongoose";
import { light } from "@adminjs/themes";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import * as M from "./models/index.js";
import { clearCache } from "./lib/cache.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const componentLoader = new ComponentLoader();
const CopyLink = componentLoader.add("CopyLink", path.join(here, "components", "copy-link.jsx"));
const ReorderTeam = componentLoader.add("ReorderTeam", path.join(here, "components", "reorder-team.jsx"));

const TEAM_GROUPS = [["CURRENT", "Current team"], ["PDF_ALUMNI", "Post-doctoral alumni"], ["PHD_ALUMNI", "Ph.D. alumni"], ["MTECH_ALUMNI", "M.Tech. alumni"], ["BTECH_ALUMNI", "B.Tech. alumni"]];
/** Drag-to-reorder page: GET lists each group in its saved order, POST saves one group's new order. */
async function reorderTeamHandler(request, _response, context) {
  const admin = context.currentAdmin;
  if (!admin) return { error: "Please sign in." };
  if (request.method === "post") {
    const { category, ids } = request.payload ?? {};
    if (!TEAM_GROUPS.some(([c]) => c === category) || !Array.isArray(ids) || !ids.length) return { error: "Nothing to save." };
    const rows = await M.TeamMember.find({ _id: { $in: ids }, category }).select("_id order").lean();
    if (rows.length !== ids.length || new Set(ids).size !== ids.length) return { error: "The list is out of date. Reload the page and try again." };
    const before = Object.fromEntries(rows.map((x) => [String(x._id), x.order]));
    await M.TeamMember.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: id, category }, update: { $set: { order: i } } } })));
    await M.AuditLog.create({ user: admin.id, userEmail: admin.email ?? "unknown", action: "UPDATE", resource: "TeamMember", recordId: `reorder:${category}`, before: before, after: Object.fromEntries(ids.map((id, i) => [id, i])) });
    clearCache();
    return { ok: true };
  }
  const all = await M.TeamMember.find().sort({ order: 1 }).select("name honorific designation category order").lean();
  return { groups: TEAM_GROUPS.map(([category, title]) => ({ category, title, members: all.filter((m) => m.category === category).map((m) => ({ id: String(m._id), name: `${m.honorific ?? ""} ${m.name}`.trim(), detail: m.designation ?? "" })) })) };
}
// Full URL used by the Copy button for site-relative links ("/files/...").
const siteUrl = process.env.PUBLIC_SITE_URL || (process.env.FRONTEND_ORIGIN ?? "").split(",")[0].trim();

AdminJS.registerAdapter({ Database: AdminMongoose.Database, Resource: AdminMongoose.Resource });

const ownerOnly = ({ currentAdmin }) => currentAdmin?.role === "OWNER";
const strip = (o) => (o ? JSON.parse(JSON.stringify(o, (k, v) => (k === "passwordHash" ? "[hidden]" : v))) : null);
const rid = (req) => req.params?.recordId ?? null;

async function audit(ctx, action, recordId, before, after) {
  const u = ctx.currentAdmin;
  await M.AuditLog.create({ user: u?.id, userEmail: u?.email ?? "unknown", action, resource: ctx.resource.id(), recordId, before: strip(before), after: strip(after) });
}

/** Adds create/update/delete audit logging to a resource. */
function audited(name, options = {}) {
  const Model = M[name];
  const keep = (s) => ({ ...(options.actions?.[s] ?? {}) });
  const before = async (req, ctx) => { if (req.method === "post" && rid(req)) ctx._before = await Model.findById(rid(req)).lean(); return req; };
  return {
    ...options,
    actions: {
      ...options.actions,
      new: { ...keep("new"), after: [async (res, req, ctx) => {
        if (req.method === "post" && !Object.keys(res.record?.errors ?? {}).length && res.record?.params?._id)
          await audit(ctx, "CREATE", String(res.record.params._id), null, res.record.params);
        clearCache();
        return res;
      }] },
      edit: { ...keep("edit"), before: [...[].concat(keep("edit").before ?? []), before], after: [async (res, req, ctx) => {
        if (req.method === "post" && !Object.keys(res.record?.errors ?? {}).length)
          await audit(ctx, "UPDATE", rid(req), ctx._before, await Model.findById(rid(req)).lean());
        clearCache();
        return res;
      }] },
      delete: { ...keep("delete"), before: [async (req, ctx) => { if (rid(req)) ctx._before = await Model.findById(rid(req)).lean(); return req; }],
        after: [async (res, req, ctx) => { if (res.notice?.type !== "error") await audit(ctx, "DELETE", rid(req), ctx._before, null); clearCache(); return res; }] },
      bulkDelete: { ...keep("bulkDelete"), isAccessible: ownerOnly, after: [async (res) => { clearCache(); return res; }] },
    },
  };
}

/** EDITORs cannot change what is public: Public and Link are dropped from their edits (the OWNER decides what is published). */
const editorLimits = async (req, ctx) => {
  if (req.method === "post" && ctx.currentAdmin?.role !== "OWNER") for (const k of ["isPublic", "url"]) delete req.payload?.[k];
  return req;
};

const longText = { type: "textarea", props: { rows: 12 } };
const hideSeed = { seedKey: { isVisible: { list: false, filter: false, show: true, edit: false } } };
const none = { new: { isAccessible: false }, edit: { isAccessible: false }, delete: { isAccessible: false }, bulkDelete: { isAccessible: false } };

async function hashPw(req) {
  if (req.method === "post") {
    const p = req.payload ?? {};
    if (p.newPassword) p.passwordHash = await bcrypt.hash(String(p.newPassword), 12);
    else if (!rid(req) && !p.passwordHash) throw new Error("Password required");
    delete p.newPassword;
  }
  return req;
}

export async function buildAdmin(sessionOptions) {
  const content = (name, options = {}) => ({ resource: M[name], options: audited(name, { navigation: { name: "Content" }, ...options, properties: { ...hideSeed, ...options.properties } }) });
  const system = { navigation: { name: "System (owner only)" } };
  const sys = { list: { isAccessible: ownerOnly }, show: { isAccessible: ownerOnly }, new: { isAccessible: ownerOnly }, edit: { isAccessible: ownerOnly }, delete: { isAccessible: ownerOnly }, bulkDelete: { isAccessible: ownerOnly } };

  const admin = new AdminJS({
    rootPath: "/admin",
    branding: { companyName: "John Jose | site admin", withMadeWithLove: false },
    defaultTheme: light.id, availableThemes: [light], componentLoader,
    pages: { "Reorder team": { component: ReorderTeam, icon: "Move", handler: reorderTeamHandler } },
    locale: { language: "en", translations: { en: { resources: { Asset: { properties: { title: "Title", kind: "Kind", group: "Group", isPublic: "Public", url: "Link", note: "Note" } } } } } },
    resources: [
      content("SiteProfile", { properties: { intro: longText }, actions: { new: { isAccessible: false }, delete: { isAccessible: false }, bulkDelete: { isAccessible: false } } }),
      content("NewsItem", { listProperties: ["rawDate", "date", "category", "text", "published"], properties: { text: longText }, sort: { sortBy: "date", direction: "desc" } }),
      content("Publication", { listProperties: ["code", "type", "year", "title", "published"], properties: { title: longText, authors: { type: "textarea" } }, sort: { sortBy: "year", direction: "desc" } }),
      content("Project", { listProperties: ["code", "title", "status", "published"] }),
      content("Course", { listProperties: ["year", "term", "code", "title"], sort: { sortBy: "year", direction: "desc" } }),
      content("Event", { listProperties: ["year", "title", "published", "archived"], sort: { sortBy: "year", direction: "desc" } }),
      content("EventSection", { listProperties: ["event", "order", "heading", "archived"], properties: { body: { type: "textarea", props: { rows: 18 } } } }),
      content("EventLink"),
      content("TeamMember", { listProperties: ["name", "category", "designation", "endYear", "published"] }),
      content("ResearchArea"), content("ExternalProfile"), content("Education"), content("Experience"),
      // Assets: the OWNER creates, deletes and changes Public/Link; EDITORs may fix title, kind, group and note.
      { resource: M.Asset, options: audited("Asset", {
        navigation: { name: "Content" }, sort: { sortBy: "title", direction: "asc" },
        listProperties: ["title", "kind", "isPublic", "url"], showProperties: ["title", "kind", "group", "isPublic", "url", "note"],
        editProperties: ["title", "kind", "group", "isPublic", "url", "note"], filterProperties: ["title", "kind", "group", "isPublic"],
        properties: { url: { components: { list: CopyLink, show: CopyLink }, custom: { siteUrl } }, note: { type: "textarea" } },
        actions: { new: { isAccessible: ownerOnly }, delete: { isAccessible: ownerOnly }, edit: { before: [editorLimits] }, bulkDelete: { isAccessible: ownerOnly } },
      }) },
      { resource: M.User, options: audited("User", { ...system, listProperties: ["email", "name", "role", "active"],
        properties: { passwordHash: { isVisible: false }, newPassword: { type: "password", isVisible: { list: false, show: false, edit: true, filter: false } } },
        actions: { ...sys, new: { ...sys.new, before: hashPw }, edit: { ...sys.edit, before: hashPw } } }) },
      { resource: M.AuditLog, options: { ...system, sort: { sortBy: "at", direction: "desc" }, listProperties: ["at", "userEmail", "action", "resource", "recordId"], actions: { list: sys.list, show: sys.show, ...none } } },
    ],
  });
  // Custom components (the Copy button) are bundled by initialize() in production and by watch() in development.
  if (process.env.NODE_ENV === "production") await admin.initialize(); else await admin.watch();

  const router = AdminJSExpress.buildAuthenticatedRouter(admin, {
    authenticate: async (email, password) => {
      const u = await M.User.findOne({ email: String(email).toLowerCase().trim() });
      if (!u || !u.active || !(await bcrypt.compare(password, u.passwordHash))) return null;
      await M.AuditLog.create({ user: u._id, userEmail: u.email, action: "LOGIN", resource: "User", recordId: String(u._id) });
      return { email: u.email, title: u.name, id: String(u._id), role: u.role };
    },
    cookiePassword: process.env.SESSION_SECRET,
    cookieName: "adminjs",
  }, null, sessionOptions);
  return { admin, router };
}
void mongoose;

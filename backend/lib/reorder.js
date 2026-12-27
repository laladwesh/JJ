// Drag-to-reorder support for the admin: which lists can be reordered, and how a saved order is validated and written.
// Only lists that the public site really displays in "order" are offered (news, courses and events are ordered by date/year instead).
import * as M from "../models/index.js";
import { clearCache } from "./cache.js";

const name = (m, ...f) => f.map((k) => m[k]).filter(Boolean).join(" ").trim();
const TEAM = [["CURRENT", "Current team"], ["PDF_ALUMNI", "Post-doctoral alumni"], ["PHD_ALUMNI", "Ph.D. alumni"], ["MTECH_ALUMNI", "M.Tech. alumni"], ["BTECH_ALUMNI", "B.Tech. alumni"]];
const PUB_TYPES = [["JOURNAL", "Journal articles"], ["CONFERENCE", "Conference papers"], ["BOOK_CHAPTER", "Book chapters"]];
const one = (key, title, Model, filter, item) => ({ key, title, Model, filter, item });

/** Each set returns its pickers (extra drop-downs) and its lists. */
export const SETS = {
  team: { label: "Students: current team and alumni", async build() {
    return { pickers: [], lists: TEAM.map(([c, t]) => one(c, t, M.TeamMember, { category: c }, (m) => ({ name: name(m, "honorific", "name"), detail: m.designation ?? "" }))) };
  } },
  areas: { label: "Home: research areas", async build() { return { pickers: [], lists: [one("areas", "Research areas", M.ResearchArea, {}, (m) => ({ name: m.title }))] }; } },
  links: { label: "Home: profile links (DBLP, Scholar, ...)", async build() { return { pickers: [], lists: [one("links", "Profile links", M.ExternalProfile, {}, (m) => ({ name: m.label, detail: m.url }))] }; } },
  career: { label: "Home: career", async build() { return { pickers: [], lists: [one("career", "Career", M.Experience, {}, (m) => ({ name: m.role, detail: `${m.organisation}, ${m.periodText ?? ""}` }))] }; } },
  education: { label: "Home: education", async build() { return { pickers: [], lists: [one("education", "Education", M.Education, {}, (m) => ({ name: m.degree, detail: `${m.institution}, ${m.yearsText ?? ""}` }))] }; } },
  projects: { label: "Projects", async build() { return { pickers: [], lists: [one("projects", "Funded projects", M.Project, {}, (m) => ({ name: `${m.code}  ${m.title}`, detail: m.agency ?? "" }))] }; } },
  publications: { label: "Publications (within a year)", async build(q) {
    const type = PUB_TYPES.some(([t]) => t === q.type) ? q.type : "JOURNAL";
    const years = (await M.Publication.distinct("year", { type })).sort((a, b) => b - a);
    const year = years.includes(Number(q.year)) ? Number(q.year) : years[0];
    return {
      pickers: [
        { name: "type", label: "Type", value: type, options: PUB_TYPES.map(([v, l]) => ({ value: v, label: l })) },
        { name: "year", label: "Year", value: String(year), options: years.map((y) => ({ value: String(y), label: String(y) })) },
      ],
      lists: [one("pubs", `${PUB_TYPES.find(([t]) => t === type)[1]}, ${year}`, M.Publication, { type, year }, (m) => ({ name: `${m.code}  ${m.title}`, detail: "" }))],
    };
  } },
  event: { label: "Events: sections and links of one event page", async build(q) {
    const events = await M.Event.find().sort({ year: -1, sourceOrder: 1 }).select("title year").lean();
    const ev = events.find((e) => String(e._id) === q.event) ?? events[0];
    return {
      pickers: [{ name: "event", label: "Event", value: ev ? String(ev._id) : "", options: events.map((e) => ({ value: String(e._id), label: `${e.year ?? ""}  ${e.title}`.slice(0, 90) })) }],
      lists: ev ? [
        one("sections", "Sections", M.EventSection, { event: ev._id }, (m) => ({ name: m.heading })),
        one("links", "Links", M.EventLink, { event: ev._id }, (m) => ({ name: m.label, detail: m.url ?? "" })),
      ] : [],
    };
  } },
};

const sortOrder = { order: 1, _id: 1 };

export async function reorderHandler(request, _response, context) {
  const admin = context.currentAdmin;
  if (!admin) return { error: "Please sign in." };
  const body = request.method === "post" ? (request.payload ?? {}) : (request.query ?? {});
  const setKey = SETS[body.set] ? body.set : "team";
  const query = request.method === "post" ? (body.query ?? {}) : body;
  const { pickers, lists } = await SETS[setKey].build(query);

  if (request.method === "post") {
    const list = lists.find((l) => l.key === body.key), ids = body.ids;
    if (!list || !Array.isArray(ids) || !ids.length) return { error: "Nothing to save." };
    const rows = await list.Model.find(list.filter).select("_id order").lean();
    const have = new Set(rows.map((r) => String(r._id)));
    if (ids.length !== have.size || new Set(ids).size !== ids.length || !ids.every((id) => have.has(String(id)))) return { error: "The list is out of date. Reload the page and try again." };
    await list.Model.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { $set: { order: i } } } })));
    await M.AuditLog.create({ user: admin.id, userEmail: admin.email ?? "unknown", action: "UPDATE", resource: list.Model.modelName, recordId: `reorder:${setKey}:${list.key}`,
      before: Object.fromEntries(rows.map((r) => [String(r._id), r.order])), after: Object.fromEntries(ids.map((id, i) => [String(id), i])) });
    clearCache();
    return { ok: true };
  }
  const out = [];
  for (const l of lists) {
    const docs = await l.Model.find(l.filter).sort(sortOrder).lean();
    out.push({ key: l.key, title: l.title, members: docs.map((d) => ({ id: String(d._id), ...l.item(d) })) });
  }
  return { set: setKey, sets: Object.entries(SETS).map(([value, s]) => ({ value, label: s.label })), pickers, lists: out };
}

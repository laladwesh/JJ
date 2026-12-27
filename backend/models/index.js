// Mongoose port of the former Prisma schema. Same entities and fields.
//   Postgres enum            -> String with `enum` validation
//   @db.Date / @db.Text      -> Date / String
//   Decimal                  -> Number
//   Json                     -> typed sub-document arrays
//   relation (Int id)        -> ObjectId ref
// Every seeded row has a unique `seedKey` so the seed can be re-run safely.
import mongoose from "mongoose";
const { Schema, model, models } = mongoose;
const ObjectId = Schema.Types.ObjectId;

export const ENUMS = {
  Role: ["OWNER", "EDITOR"],
  AuditAction: ["CREATE", "UPDATE", "DELETE", "LOGIN"],
  NewsCategory: ["PUBLICATION", "AWARD", "STUDENTS", "APPOINTMENT", "EVENT", "TALK", "PROJECT", "COURSE", "OTHER"],
  ProjectStatus: ["ONGOING", "COMPLETED"],
  PubType: ["JOURNAL", "CONFERENCE", "BOOK_CHAPTER"],
  Term: ["SPRING", "AUTUMN", "OTHER"],
  TeamCategory: ["CURRENT", "PDF_ALUMNI", "PHD_ALUMNI", "MTECH_ALUMNI", "BTECH_ALUMNI"],
  TeamRole: ["POSTDOC", "PHD", "MTECH", "BTECH"],
  AssetKind: ["pdf", "image", "other"],
  AssetGroup: ["publications", "events", "people", "site", "other"],
};

const seedKey = { type: String, unique: true, sparse: true };
const T = { timestamps: true };
const link = { _id: false, text: String, url: String };
const def = (name, fields, opts = T) => models[name] ?? model(name, new Schema(fields, opts));
const en = (key, extra = {}) => ({ type: String, enum: ENUMS[key], ...extra });

export const User = def("User", {
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, required: true },
  passwordHash: { type: String, required: true },
  role: en("Role", { default: "EDITOR", required: true }),
  active: { type: Boolean, default: true },
});

export const AuditLog = def("AuditLog", {
  at: { type: Date, default: Date.now, index: true },
  user: { type: ObjectId, ref: "User" },
  userEmail: { type: String, required: true },
  action: en("AuditAction", { required: true }),
  resource: { type: String, required: true },
  recordId: String,
  before: Schema.Types.Mixed,
  after: Schema.Types.Mixed,
}, { timestamps: false });
AuditLog.schema.index({ resource: 1, recordId: 1 });

/** A link to a file (or any URL) the site can show. Held-back files are simply isPublic: false. */
export const Asset = def("Asset", {
  title: { type: String, required: true, trim: true }, // e.g. "Short CV 2025"
  url: { type: String, required: true, unique: true, trim: true }, // the public link: "/files/..." on this site, or a full https:// URL
  kind: en("AssetKind", { required: true }),
  group: en("AssetGroup", { default: "other" }),
  isPublic: { type: Boolean, default: true },
  note: String,
});

/** Single document (seedKey "profile"). */
export const SiteProfile = def("SiteProfile", {
  seedKey,
  name: { type: String, required: true },
  title: String, department: String, institute: String, address: String, office: String, phone: String,
  email: String, // plain here; masked by the API
  intro: String, labName: String, labUrl: String,
  portrait: { type: ObjectId, ref: "Asset" },
  logo: { type: ObjectId, ref: "Asset" },
});

export const ResearchArea = def("ResearchArea", { seedKey, title: { type: String, required: true }, order: { type: Number, default: 0 } });
export const ExternalProfile = def("ExternalProfile", {
  seedKey, label: { type: String, required: true }, url: { type: String, required: true },
  kind: String, // DBLP, GOOGLE_SCHOLAR, SCOPUS, IRINS, LAB, VIDEO, CV, OTHER
  order: { type: Number, default: 0 },
});
export const Education = def("Education", {
  seedKey, degree: { type: String, required: true }, institution: { type: String, required: true }, institutionUrl: String,
  location: { type: String, default: "" }, yearsText: String, startYear: Number, endYear: Number, order: { type: Number, default: 0 },
});
export const Experience = def("Experience", {
  seedKey, role: { type: String, required: true }, organisation: { type: String, required: true }, organisationUrl: String,
  periodText: String, order: { type: Number, default: 0 },
});

export const NewsItem = def("NewsItem", {
  seedKey,
  rawDate: { type: String, required: true }, // exactly as written on the old page
  date: Date, // null when rawDate is not a valid calendar date
  year: { type: Number, index: true },
  dateNote: String,
  text: { type: String, required: true },
  links: [link],
  category: en("NewsCategory", { default: "OTHER" }),
  published: { type: Boolean, default: true },
  sourceOrder: { type: Number, default: 0 },
});

export const Project = def("Project", {
  seedKey, code: { type: String, required: true }, title: { type: String, required: true }, url: String, subtitle: String,
  agency: String, durationText: String, startDate: Date, endDate: Date, fundingText: { type: String, default: "" }, fundingLakhs: Number,
  statusRaw: { type: String, default: "" }, status: en("ProjectStatus", { required: true }), statusNote: String,
  johnJoseRole: { type: String, default: "" },
  people: [{ _id: false, role: String, text: String, links: [{ _id: false, name: String, url: String }] }],
  order: { type: Number, default: 0 }, published: { type: Boolean, default: true },
});

export const Publication = def("Publication", {
  seedKey, code: { type: String, required: true }, type: en("PubType", { required: true }), year: { type: Number, required: true },
  title: { type: String, required: true }, authors: String, venue: String, venueShort: String, doi: String, doiUrl: String,
  pdfAsset: { type: ObjectId, ref: "Asset" },
  pdfLegacyPath: String, // kept so a MISSING pdf can be re-linked later
  otherLinks: [link],
  order: { type: Number, default: 0 }, published: { type: Boolean, default: true },
});
Publication.schema.index({ type: 1, year: 1 });

export const Course = def("Course", {
  seedKey, year: { type: Number, required: true, index: true }, semesterRaw: String, term: en("Term", { default: "OTHER" }),
  code: String, title: { type: String, required: true }, level: String, note: { type: String, default: "" }, published: { type: Boolean, default: true },
});

export const Event = def("Event", {
  seedKey, slug: { type: String, required: true, unique: true }, title: { type: String, required: true }, kind: String, sponsor: String,
  year: { type: Number, index: true }, dateText: String, startDate: Date, endDate: Date, dateNote: String, mode: String, summary: String,
  legacyPath: String, fromTeachingTable: { type: Boolean, default: true }, archived: { type: Boolean, default: false },
  published: { type: Boolean, default: true }, sourceOrder: { type: Number, default: 0 },
});
export const EventSection = def("EventSection", {
  seedKey, event: { type: ObjectId, ref: "Event", required: true, index: true }, heading: { type: String, required: true },
  body: String, // Markdown subset (rendered by the frontend)
  legacyPage: String, archived: { type: Boolean, default: false }, order: { type: Number, default: 0 },
});
export const EventLink = def("EventLink", {
  seedKey, event: { type: ObjectId, ref: "Event", required: true, index: true }, label: { type: String, required: true }, url: String, order: { type: Number, default: 0 },
});

export const TeamMember = def("TeamMember", {
  seedKey, personKey: String, // same person listed twice (e.g. M.Tech then Ph.D) shares this
  category: en("TeamCategory", { required: true, index: true }), role: en("TeamRole", { required: true }),
  honorific: String, name: { type: String, required: true }, profileUrl: String,
  photo: { type: ObjectId, ref: "Asset" },
  designation: String, joinedText: String, periodText: String, startYear: Number, endYear: Number, researchTopic: String,
  thesisTitle: String, thesisDateText: String,
  coSupervisors: [{ _id: false, name: String, url: String }],
  background: String, currentAffiliation: String, firstJob: String, honours: [String],
  order: { type: Number, default: 0 }, published: { type: Boolean, default: true },
});

// A record created without an explicit "order" goes to the TOP of its own group (team category, publication type+year, event page, ...),
// so it never ties with an existing row. The owner can then drag it elsewhere on the admin's "Reorder lists" page.
const ORDER_GROUPS = { TeamMember: ["category"], Publication: ["type", "year"], EventSection: ["event"], EventLink: ["event"], ResearchArea: [], ExternalProfile: [], Education: [], Experience: [], Project: [] };
for (const [name, fields] of Object.entries(ORDER_GROUPS)) {
  const schema = models[name].schema;
  if (schema.__topOfGroup) continue;
  schema.__topOfGroup = true;
  schema.pre("save", async function () {
    if (!this.isNew || !this.$isDefault("order")) return;
    const first = await this.constructor.findOne(Object.fromEntries(fields.map((f) => [f, this[f]]))).sort({ order: 1 }).select("order").lean();
    this.order = first ? first.order - 1 : 0;
  });
}

export const ALL = { User, AuditLog, Asset, SiteProfile, ResearchArea, ExternalProfile, Education, Experience, NewsItem, Project, Publication, Course, Event, EventSection, EventLink, TeamMember };

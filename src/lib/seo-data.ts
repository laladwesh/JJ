// Build-time facts for metadata and JSON-LD, read from data/*.json (the seeded content). Server-side only.
// Note: these are the seeded values; edits made later in /admin appear here after the next rebuild.
import fs from "node:fs";
import path from "node:path";

const J = <T,>(f: string): T => JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", f), "utf8"));

export type Ev = { slug: string; title: string; kind: string; sponsor: string | null; year: number; dateText: string; startDate: string | null; endDate: string | null; mode: string | null };
type Pub = { code: string; type: string; year: number; title: string; authors: string; venue: string; venueShort?: string | null; doi: string | null; doiUrl: string | null };
type Proj = { code: string; title: string; agency: string; startDate: string | null; endDate: string | null };
type Course = { year: number; code: string; title: string; level: string };
type News = { date: string | null; year: number | null };
type Team = { category: string };
type Profile = { profile: { portraitLegacyPath: string; labName: string; labUrl: string; name: string };
  researchAreas: { title: string }[]; externalProfiles: { label: string; kind: string; url: string }[];
  education: { degree: string; institution: string; institutionUrl: string | null; startYear: number | null; endYear: number | null }[] };

export function load() {
  const profile = J<Profile>("profile.json"), pubs = J<Pub[]>("publications.json"), projects = J<Proj[]>("projects.json"),
    courses = J<Course[]>("courses.json"), news = J<News[]>("news.json"), team = J<Team[]>("team.json");
  const events = J<Ev[]>("events.json");
  const assets = J<{ legacyPath: string; fileName: string }[]>("assets.json");
  const count = (c: string) => team.filter((t) => t.category === c).length;
  const dated = news.map((n) => n.date).filter((d): d is string => !!d).sort();
  return {
    profile, pubs, projects, courses, news, events,
    counts: {
      journals: pubs.filter((p) => p.type === "JOURNAL").length, conferences: pubs.filter((p) => p.type === "CONFERENCE").length,
      chapters: pubs.filter((p) => p.type === "BOOK_CHAPTER").length, publications: pubs.length, projects: projects.length,
      courses: courses.length, news: news.length, events: events.length,
      current: count("CURRENT"), postdoc: count("PDF_ALUMNI"), phd: count("PHD_ALUMNI"), mtech: count("MTECH_ALUMNI"), btech: count("BTECH_ALUMNI"),
      firstCourseYear: Math.min(...courses.map((c) => c.year)), lastCourseYear: Math.max(...courses.map((c) => c.year)),
    },
    latestNewsDate: dated.at(-1) ?? null,
    portraitFile: assets.find((a) => a.legacyPath === profile.profile.portraitLegacyPath) ?? null,
  };
}

/** Events from data/events.json, plus any new ones the live API knows about (so new events get pages and sitemap entries). */
export async function allEvents(): Promise<Ev[]> {
  const byslug = new Map<string, Ev>(load().events.map((e) => [e.slug, e]));
  const api = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
  if (api) {
    try {
      const rows = await (await fetch(`${api}/api/events`, { signal: AbortSignal.timeout(8000) })).json();
      for (const e of rows) if (!byslug.has(e.slug)) byslug.set(e.slug, { slug: e.slug, title: e.title, kind: e.kind, sponsor: e.sponsor ?? null, year: e.year, dateText: e.dateText, startDate: null, endDate: null, mode: e.mode ?? null });
    } catch { /* API not reachable at build time: data/events.json only */ }
  }
  return [...byslug.values()];
}

/** Width and height of a JPEG/PNG on disk, or null. Used for og:image dimensions. */
export function imageSize(file: string): { width: number; height: number } | null {
  try {
    const b = fs.readFileSync(file);
    if (b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  } catch { /* missing file */ }
  return null;
}

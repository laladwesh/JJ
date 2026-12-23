// Teaching page parser -> data/courses.json and the workshop list used by events.ts
import { page, clean, linksIn, canonicalPath, loadPages, MONTHS, isoDate, type Link } from "./lib.ts";

export interface CourseRow {
  seedKey: string;
  year: number;
  semesterRaw: string;
  term: "SPRING" | "AUTUMN" | "OTHER"; // Jan-Apr/Jun = SPRING, Jul-Nov = AUTUMN (IITG calendar)
  code: string; // "CS 223"
  title: string;
  level: string; // B.Tech | M.Tech | Elective | ...
  note: string; // text in [brackets], verbatim
  rawLine: string;
  sourceOrder: number;
}

export interface WorkshopRow {
  seedKey: string;
  year: number;
  title: string;
  dateText: string;
  startDate: string | null;
  endDate: string | null;
  dateNote: string | null;
  kind: string;
  sponsor: string | null;
  resources: Link[];
  pagePath: string | null; // canonical path of a scraped satellite page, when one exists
  sourceOrder: number;
}

export function parseCourses(): CourseRow[] {
  const { $ } = page("teaching.html");
  const t = $("table[border='1']").first();
  const rows: CourseRow[] = [];
  t.find("tr").each((_, tr) => {
    const td = $(tr).children("td");
    const year = Number(clean(td.eq(0).text()));
    if (!year) return; // header row
    const semesterRaw = clean(td.eq(1).text());
    const rawLine = clean(td.eq(2).text());
    const m = rawLine.match(/^([A-Z]{2,3}\s*\d{3}[A-Z]?)\s*-\s*(.*?)\s*(?:\[(.*)\])?$/);
    const note = m?.[3] ?? "";
    const level = /m\.?tech/i.test(note) ? "M.Tech" : /b\.?tech/i.test(note) ? "B.Tech" : /elective/i.test(note) ? "Elective" : "Other";
    rows.push({
      seedKey: `course-${year}-${/jan/i.test(semesterRaw) ? "spring" : /jul/i.test(semesterRaw) ? "autumn" : "other"}-${(m?.[1] ?? rawLine).replace(/\s+/g, "")}`,
      year,
      semesterRaw,
      term: /^jan/i.test(semesterRaw) ? "SPRING" : /^jul/i.test(semesterRaw) ? "AUTUMN" : "OTHER",
      code: m?.[1].replace(/\s+/g, " ") ?? "",
      title: m?.[2] ?? rawLine,
      level,
      note,
      rawLine,
      sourceOrder: rows.length + 1,
    });
  });
  return rows;
}

/** "24 July - 13 October, 2023" / "18, 25 June & 2, 9 July, 2021" -> [start,end]. */
export function parseDateRange(text: string): { start: string | null; end: string | null; note: string | null } {
  const year = (text.match(/(\d{4})\s*\.?\s*$/) || text.match(/(\d{4})/) || [])[1];
  if (!year) return { start: null, end: null, note: `no year in "${text}"` };
  const tokens = text.replace(/&/g, " ").match(/[A-Za-z]+|\d+/g) ?? [];
  const dates: string[] = [];
  let pending: number[] = [];
  for (const tk of tokens) {
    if (/^\d+$/.test(tk)) {
      if (tk.length <= 2) pending.push(Number(tk));
    } else {
      const mo = MONTHS[tk.toLowerCase()];
      if (mo) {
        for (const d of pending) {
          const iso = isoDate(Number(year), mo, d);
          if (iso) dates.push(iso);
        }
        pending = [];
      }
    }
  }
  if (!dates.length) return { start: null, end: null, note: `could not read dates from "${text}"` };
  dates.sort();
  return { start: dates[0], end: dates[dates.length - 1], note: null };
}

function classify(title: string): { kind: string; sponsor: string | null } {
  const sponsor = (title.match(/^((?:MHRD|DeitY-E&ICT Academy|TEQIP-[IV]+|ISEA Project Phase II|SERB-INAE)[^ ]*(?: sponsored| Sponsored)?)/i) || [])[1] ?? null;
  const k =
    /SPARC/i.test(title) ? "SPARC_WORKSHOP"
    : /NPTEL/i.test(title) ? "NPTEL_COURSE"
    : /GIAN/i.test(title) ? "GIAN_COURSE"
    : /TEQIP/i.test(title) ? "TEQIP_COURSE"
    : /ISEA/i.test(title) ? "ISEA_EVENT"
    : /INAE/i.test(title) ? "INAE_WORKSHOP"
    : /Ishan Vikas/i.test(title) ? "PROGRAMME"
    : /FDP|Faculty Development/i.test(title) ? "FDP"
    : /Conference|GCON/i.test(title) ? "CONFERENCE"
    : "OTHER";
  return { kind: k, sponsor: sponsor?.replace(/\s*sponsored$/i, "") ?? null };
}

export function parseWorkshops(): WorkshopRow[] {
  const pg = page("teaching.html");
  const { $ } = pg;
  const t = $("table[border='1']").eq(1);
  const known = new Set(loadPages().map((p) => p.canonical));
  const rows: WorkshopRow[] = [];
  t.find("tr").each((_, tr) => {
    const td = $(tr).children("td");
    const year = Number(clean(td.eq(0).text()));
    if (!year) return;
    const title = clean(td.eq(1).text());
    const dateText = clean(td.eq(2).text()).replace(/\.$/, "");
    const resources = linksIn($, td.eq(3), pg.url);
    const { start, end, note } = parseDateRange(dateText);
    const pagePath = resources.map((r) => canonicalPath(r.url)).find((p) => known.has(p) && p !== "") ?? null;
    const { kind, sponsor } = classify(title);
    rows.push({
      seedKey: `workshop-${year}-${rows.length + 1}`,
      year,
      title,
      dateText,
      startDate: start,
      endDate: end,
      dateNote: note,
      kind,
      sponsor,
      resources,
      pagePath,
      sourceOrder: rows.length + 1,
    });
  });
  return rows;
}

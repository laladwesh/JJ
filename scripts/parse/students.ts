// Students page parser -> data/team.json
import { page, clean, textLines, resolveHref, isPlaceholderUrl, canonicalPath } from "./lib.ts";

export type TeamCategory = "CURRENT" | "PDF_ALUMNI" | "PHD_ALUMNI" | "MTECH_ALUMNI" | "BTECH_ALUMNI";

export interface TeamRow {
  seedKey: string;
  category: TeamCategory;
  status: "CURRENT" | "ALUMNI";
  role: "POSTDOC" | "PHD" | "MTECH" | "BTECH";
  honorific: string | null;
  name: string;
  profileUrl: string | null;
  photoLegacyPath: string | null; // path under /johnjose/ (null when the page used an "xx" placeholder)
  designation: string;
  joinedText: string | null; // current members: "January 2025"
  periodText: string | null; // alumni: "2019 - 2025" / "2022 to 2023"
  startYear: number | null;
  endYear: number | null; // year of completion (alumni) as listed in the first column
  researchTopic: string | null;
  thesisTitle: string | null; // thesis (Ph.D, M.Tech) or project (B.Tech)
  thesisDateText: string | null; // "[May 2024]"
  coSupervisors: { name: string; url: string | null }[];
  background: string | null; // prior degrees, current members only
  currentAffiliation: string | null;
  firstJob: string | null;
  honours: string[];
  extraLines: string[]; // anything not recognised, kept verbatim
  sourceOrder: number;
}

const CATS: [RegExp, TeamCategory][] = [
  [/^PDF Alumni/i, "PDF_ALUMNI"],
  [/^Ph\.?D Alumni/i, "PHD_ALUMNI"],
  [/^M\.?Tech Alumni/i, "MTECH_ALUMNI"],
  [/^B\.?Tech Alumni/i, "BTECH_ALUMNI"],
];

const ROLE: Record<TeamCategory, TeamRow["role"]> = {
  CURRENT: "PHD", PDF_ALUMNI: "POSTDOC", PHD_ALUMNI: "PHD", MTECH_ALUMNI: "MTECH", BTECH_ALUMNI: "BTECH",
};

export function parseTeam(): TeamRow[] {
  const pg = page("students.html");
  const { $ } = pg;
  const out: TeamRow[] = [];
  let category: TeamCategory = "CURRENT";
  const counters: Record<string, number> = {};

  // Start after the "Current Team" heading; walk every <tr> in document order.
  $("tr").each((_, tr) => {
    const cells = $(tr).children("td");
    const labelText = clean($(tr).text());
    if (cells.length === 1 && cells.first().attr("colspan")) {
      const hit = CATS.find(([re]) => re.test(labelText));
      if (hit) category = hit[1];
      return;
    }
    if (cells.length < 4) return;
    const first = clean(cells.eq(0).text());
    const isCurrent = category === "CURRENT" && /^\d+\.$/.test(first);
    const isAlumni = category !== "CURRENT" && /^\d{4}$/.test(first);
    if (!isCurrent && !isAlumni) return;
    // Nested tables can make a row appear inside a larger row; only take leaf rows.
    if ($(tr).find("tr").length) return;

    counters[category] = (counters[category] ?? 0) + 1;
    const nameCell = cells.eq(1);
    const img = nameCell.find("img").first().attr("src") ?? "";
    const photoUrl = resolveHref(img.replace(/"+$/, ""), pg.url);
    const photoLegacyPath =
      photoUrl && !/\/xx(\.\w+)?$/i.test(photoUrl) ? canonicalPath(photoUrl) : null;

    const links = nameCell.find("a[href]").toArray().map((a) => resolveHref($(a).attr("href"), pg.url));
    const profileUrl = links.find((u) => u && !isPlaceholderUrl(u)) ?? null;
    const nameText = clean(nameCell.clone().find("img").remove().end().text());
    const hm = nameText.match(/^(Dr\.|Mr\.|Ms\.|Mrs\.|Prof\.)\s*(.*)$/);
    const honorific = hm?.[1] ?? null;
    const name = hm?.[2] ?? nameText;

    const l2 = textLines($, cells.eq(2));
    const l3 = textLines($, cells.eq(3));
    const designation = l2[0] ?? "";
    let joinedText: string | null = null;
    let periodText: string | null = null;
    const coSup: TeamRow["coSupervisors"] = [];
    const extra: string[] = [];
    for (const line of l2.slice(1)) {
      if (/^Joined\s*-/i.test(line)) joinedText = clean(line.replace(/^Joined\s*-\s*/i, ""));
      else if (/^\d{4}\s*(-|to)\s*\d{4}$/.test(line)) periodText = line;
      else if (/^Co-supervised/i.test(line)) coSup.push(...coSupLinks($, cells.eq(2), line));
      else extra.push(line);
    }

    let researchTopic: string | null = null;
    let thesisTitle: string | null = null;
    let thesisDateText: string | null = null;
    let currentAffiliation: string | null = null;
    let firstJob: string | null = null;
    let background: string | null = null;
    const honours: string[] = [];
    for (const line of l3) {
      let m: RegExpMatchArray | null;
      if ((m = line.match(/^Research Topic:\s*(.*)$/i))) {
        const { text, date } = splitDate(m[1]);
        researchTopic = text;
        if (date) thesisDateText = date; // postdoc alumni carry the end date here
      } else if ((m = line.match(/^(?:Thesis|Project) title:\s*(.*)$/i))) {
        const { text, date } = splitDate(m[1]);
        thesisTitle = text;
        thesisDateText = date;
      } else if ((m = line.match(/^Current (?:Job )?Affiliation:\s*(.*)$/i))) currentAffiliation = m[1].replace(/\.$/, "");
      else if ((m = line.match(/^First Job Assignment:\s*(.*)$/i))) firstJob = m[1].replace(/\.$/, "");
      else if (/^Best\b/i.test(line)) honours.push(line.replace(/\.$/, ""));
      else if (/^\[Co-supervised/i.test(line)) coSup.push(...coSupLinks($, cells.eq(3), line));
      else if (/^(Ph\.?D|M\.?Tech|B\.?Tech|MCA|BCA|M\.?Sc)/i.test(line)) background = background ? `${background}; ${line}` : line;
      else extra.push(line);
    }

    const years = periodText?.match(/(\d{4})\s*(?:-|to)\s*(\d{4})/);
    const startYear = years ? Number(years[1]) : joinedText ? Number((joinedText.match(/\d{4}/) || [])[0]) || null : null;
    const status = category === "CURRENT" ? "CURRENT" : "ALUMNI";
    out.push({
      seedKey: `team-${category.toLowerCase()}-${counters[category]}`,
      category,
      status,
      role: category === "CURRENT" ? (/post/i.test(designation) ? "POSTDOC" : /m\.?tech/i.test(designation) ? "MTECH" : "PHD") : ROLE[category],
      honorific,
      name,
      profileUrl,
      photoLegacyPath,
      designation,
      joinedText,
      periodText,
      startYear,
      endYear: isAlumni ? Number(first) : null,
      researchTopic,
      thesisTitle,
      thesisDateText,
      coSupervisors: coSup,
      background,
      currentAffiliation,
      firstJob,
      honours,
      extraLines: extra,
      sourceOrder: out.length + 1,
    });
  });
  return out;
}

function splitDate(s: string): { text: string; date: string | null } {
  const m = s.match(/^(.*?)\s*\[([^\]]+)\]\.?\s*$/);
  return m ? { text: clean(m[1]).replace(/\.$/, ""), date: m[2] } : { text: clean(s).replace(/\.$/, ""), date: null };
}

function coSupLinks($: ReturnType<typeof page>["$"], cell: ReturnType<ReturnType<typeof page>["$"]>, line: string) {
  const res: { name: string; url: string | null }[] = [];
  cell.find("a[href]").each((_, a) => {
    const t = clean($(a).text());
    if (line.includes(t) && /Prof\.|Dr\./.test(t)) res.push({ name: t, url: resolveHref($(a).attr("href"), "https://www.iitg.ac.in/johnjose/") });
  });
  if (!res.length) {
    const m = line.match(/Co-supervised by\s*(.*?)\]?$/i);
    if (m) res.push({ name: clean(m[1]), url: null });
  }
  return res;
}

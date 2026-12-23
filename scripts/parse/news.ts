// News parser -> data/news.json
import { page, clean, linksIn, isoDate, type Link } from "./lib.ts";

export type NewsCategory =
  | "PUBLICATION" | "AWARD" | "STUDENTS" | "APPOINTMENT" | "EVENT" | "TALK" | "PROJECT" | "COURSE" | "OTHER";

export interface NewsRow {
  seedKey: string;
  sourceOrder: number; // 1 = newest in the scrape
  rawDate: string; // exactly as written ("01.18.2024")
  date: string | null; // ISO yyyy-mm-dd when the raw date is a valid DD.MM.YYYY
  dateValid: boolean;
  year: number | null; // year as written, even when the full date is invalid
  dateNote: string | null;
  text: string;
  links: Link[];
  category: NewsCategory;
  categoryRule: string;
}

const RULES: [NewsCategory, RegExp, string][] = [
  ["AWARD", /\b(award|best (student|ph\.?d|m\.?tech|paper|thesis)|PMRF|travel grant|young achiever)\b/i, "award keywords"],
  ["STUDENTS", /\b(defended|rejoined|submitted (his|her) ph|joined (as|AMD|Intel|INRIA|NSSCE|Vayavya)|received an offer|job joined|offer for the post|joined .* (as|at) )/i, "student milestone keywords"],
  ["COURSE", /\bNPTEL\b/i, "NPTEL"],
  ["PROJECT", /\b(project|funding|funded|grant approval|MoU|SERB|Co-PI|faculty award)\b.*\b(received|approved|signed|got|joined|award)|MoU signed|got R&D funding|grant approval/i, "project/funding keywords"],
  ["PUBLICATION", /\b(paper|papers|work|works|submissions?|chapter|presented)\b.*\b(acc+epted|available|presented|presentation)|acc+epted (in|for)|book chapter/i, "accepted-paper keywords"],
  ["EVENT", /\b(workshops?|FDP|conclave|short term course|promotional video)\b/i, "event keywords"],
  ["TALK", /\b(invited|session chair|visited|visiting|moderating|presentation at)\b/i, "talk/visit keywords"],
  ["APPOINTMENT", /\b(appointed|nominated|inducted|took charge|serving as|joined (the )?editorial|joined as co-pi|vice chair|chair|co-chair)\b/i, "role keywords"],
];

export function categorise(text: string): { category: NewsCategory; rule: string } {
  for (const [cat, re, why] of RULES) if (re.test(text)) return { category: cat, rule: why };
  return { category: "OTHER", rule: "no rule matched" };
}

export function parseNews(): NewsRow[] {
  const pg = page("news.html");
  const { $ } = pg;
  const items = $("li").filter((_, li) => $(li).children("b").first().text().match(/^\s*\d{2}\.\d{2}\.\d{4}/) !== null);
  const total = items.length;

  const rows: NewsRow[] = items
    .map((i, li) => {
      const el = $(li);
      const rawDate = clean(el.children("b").first().text()).replace(/:$/, "");
      const dm = rawDate.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
      let date: string | null = null;
      let dateNote: string | null = null;
      if (dm) {
        date = isoDate(Number(dm[3]), Number(dm[2]), Number(dm[1]));
        if (!date) {
          dateNote = `Invalid calendar date "${rawDate}" (read as DD.MM.YYYY).`;
          const swapped = isoDate(Number(dm[3]), Number(dm[1]), Number(dm[2]));
          if (swapped) dateNote += ` Looks like MM.DD.YYYY (${swapped}) but its position in the list suggests a different date; owner should confirm.`;
        }
      } else {
        dateNote = `Unparseable date text "${rawDate}".`;
      }
      const body = el.clone();
      body.children("b").first().remove();
      body.find("img").remove();
      const text = clean(body.text());
      const { category, rule } = categorise(text);
      return {
        seedKey: `news-${total - i}`, // numbered from the oldest, so new items never shift keys
        sourceOrder: i + 1,
        rawDate,
        date,
        dateValid: !!date,
        year: dm ? Number(dm[3]) : null,
        dateNote,
        text,
        links: linksIn($, el, pg.url).filter((l) => l.url),
        category,
        categoryRule: rule,
      } satisfies NewsRow;
    })
    .get();

  flagOutOfSequence(rows);
  return rows;
}

/** The list is newest-first. Items that break that order by > 31 days are flagged, not changed. */
function flagOutOfSequence(rows: NewsRow[]) {
  const t = rows.map((r) => (r.date ? Date.parse(r.date) : null));
  const idx = rows.map((_, i) => i).filter((i) => t[i] !== null);
  // Longest non-increasing subsequence = items that are in sequence.
  const n = idx.length;
  const len = new Array(n).fill(1);
  const prev = new Array(n).fill(-1);
  for (let a = 0; a < n; a++)
    for (let b = 0; b < a; b++)
      if (t[idx[b]]! >= t[idx[a]]! && len[b] + 1 > len[a]) { len[a] = len[b] + 1; prev[a] = b; }
  let best = 0;
  for (let a = 0; a < n; a++) if (len[a] > len[best]) best = a;
  const keep = new Set<number>();
  for (let a = best; a >= 0; a = prev[a]) keep.add(idx[a]);
  const kept = idx.filter((i) => keep.has(i));
  for (const i of idx) {
    if (keep.has(i)) continue;
    // nearest kept neighbours before/after in list order
    const before = [...kept].reverse().find((k) => k < i);
    const after = kept.find((k) => k > i);
    const hi = before !== undefined ? t[before]! : Infinity;
    const lo = after !== undefined ? t[after]! : -Infinity;
    const dev = Math.max(t[i]! - hi, lo - t[i]!) / 86400000;
    if (dev > 31) {
      const note = `Out of sequence: list is newest-first but this date (${rows[i].rawDate}) sits ${Math.round(dev)} days away from its neighbours; possible typo.`;
      rows[i].dateNote = rows[i].dateNote ? `${rows[i].dateNote} ${note}` : note;
    }
  }
}

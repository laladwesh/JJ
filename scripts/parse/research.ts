// Research page parser -> data/projects.json, data/publications.json
import * as cheerio from "cheerio";
import { page, clean, resolveHref, canonicalPath, isAssetUrl, MONTHS, isoDate } from "./lib.ts";

export interface Person { role: string; text: string; links: { name: string; url: string }[] }

export interface ProjectRow {
  seedKey: string;
  code: string; // P1..P9
  title: string;
  url: string | null;
  subtitle: string | null;
  agency: string;
  durationText: string;
  startDate: string | null;
  endDate: string | null;
  fundingText: string;
  fundingLakhs: number | null;
  statusRaw: string; // as written on the page: ongoing | completed
  status: "ONGOING" | "COMPLETED";
  statusNote: string | null;
  johnJoseRole: string;
  people: Person[];
  sourceOrder: number;
}

export type PubType = "JOURNAL" | "CONFERENCE" | "BOOK_CHAPTER";

export interface PublicationRow {
  seedKey: string;
  code: string; // J29, C73, B1
  type: PubType;
  year: number;
  title: string;
  authors: string;
  venue: string; // venue/journal details exactly as written
  venueShort: string | null; // text in [BRACKETS], e.g. ACM-TECS, ISVLSI-2025
  doi: string | null;
  doiUrl: string | null; // best external link (DOI or publisher page)
  pdfLegacyPath: string | null; // path under /johnjose/ when a PDF link exists
  pdfUrl: string | null;
  otherLinks: { text: string; url: string }[];
  sourceOrder: number;
}

const DOI_RE = /10\.\d{4,9}\/[^\s?#"']+/;

function monthYear(s: string): string | null {
  const m = s.trim().match(/^([A-Za-z]+)\.?\s*(\d{4})$/);
  if (!m) return null;
  const mo = MONTHS[m[1].toLowerCase()];
  return mo ? isoDate(Number(m[2]), mo, 1) : null;
}

export function parseProjects(): ProjectRow[] {
  const pg = page("publications.html");
  const { $ } = pg;
  const rows: ProjectRow[] = [];
  const lis = $("li").filter((_, li) => /^\s*P\d+\./.test($(li).children("b").first().text()));
  lis.each((i, li) => {
    const html = $(li).html() ?? "";
    const head = $(li).children("b").first();
    const headText = clean(head.text());
    const code = headText.match(/^(P\d+)\./)![1];
    const titleEl = head.find("a").first();
    const title = clean((titleEl.length ? titleEl.text() : headText.replace(/^P\d+\.\s*/, "")).replace(/\.$/, ""));
    const url = resolveHref(titleEl.attr("href"), pg.url);

    // Split the rest into lines on <br>
    // The last <li> is never closed in the source, so cut at the first structural boundary.
    let afterHead = html.slice(html.indexOf("</b>") + 4);
    const cut = afterHead.search(/<\/ul>|<section|<table|<hr|<font[^>]*FF2E4E/i);
    if (cut >= 0) afterHead = afterHead.slice(0, cut);
    const lines = afterHead
      .split(/<br\s*\/?>/i)
      .map((l) => l.replace(/&nbsp;?/gi, " "))
      .filter((l) => clean(cheerio.load(`<x>${l}</x>`)("x").text()));

    let subtitle: string | null = null;
    let agency = "";
    let duration = "";
    const people: Person[] = [];
    for (const l of lines) {
      const $l = cheerio.load(`<x>${l}</x>`);
      const t = clean($l("x").text());
      if (/^\(.*\)$/.test(t)) subtitle = t.replace(/^\(|\)$/g, "");
      else if (/^Sponsoring\s+Agency\s*:/i.test(t)) agency = clean(t.replace(/^Sponsoring\s+Agency\s*:/i, "")).replace(/\.$/, "");
      else if (/^Duration\s*&\s*Funding\s*:/i.test(t)) duration = clean(t.replace(/^Duration\s*&\s*Funding\s*:/i, ""));
      else {
        // people line(s): "Role: name, affil || Role: name"
        for (const segHtml of l.split("||")) {
          const $s = cheerio.load(`<x>${segHtml}</x>`);
          const st = clean($s("x").text());
          if (!st) continue;
          const rm = st.match(/^([A-Za-z\- ]*(?:Investigators?|Collaborator|Mentor|Leader|Co-PI|PI))\s*:\s*(.*)$/);
          const links = $s("a")
            .map((_, a) => ({ name: clean($s(a).text()), url: resolveHref($s(a).attr("href"), pg.url) ?? "" }))
            .get()
            .filter((x) => x.url);
          if (rm) people.push({ role: rm[1].trim(), text: rm[2].replace(/\.$/, ""), links });
          else if (people.length) {
            // continuation of the previous role (e.g. second line of a multi-institution team)
            const prev = people[people.length - 1];
            prev.text += " && " + st.replace(/\.$/, "");
            prev.links.push(...links);
          }
        }
      }
    }

    const statusRaw = (duration.match(/\[(\w+)\]/) || [])[1]?.toLowerCase() ?? "";
    const fm = duration.match(/Rs\.?\s*([\d.]+)\s*lakhs?/i);
    const rangeText = clean(duration.replace(/,?\s*Rs\.?.*$/i, ""));
    const [s, e] = rangeText.split(/\s*-\s*/);
    const endDate = e ? monthYear(e.replace(/\.$/, "")) : null;
    const jj = people.find((p) => /john jose/i.test(p.text) || p.links.some((l) => /johnjose/i.test(l.url)));
    let statusNote: string | null = null;
    const status = statusRaw === "ongoing" ? "ONGOING" : "COMPLETED";
    if (status === "ONGOING" && endDate && endDate < "2026-12-01")
      statusNote = `Marked [ongoing] but the stated end date (${e}) has passed; owner to confirm.`;
    rows.push({
      seedKey: `project-${code}`,
      code,
      title,
      url,
      subtitle,
      agency,
      durationText: rangeText,
      startDate: s ? monthYear(s) : null,
      endDate,
      fundingText: fm ? `Rs. ${fm[1]} lakhs` : "",
      fundingLakhs: fm ? Number(fm[1]) : null,
      statusRaw,
      status,
      statusNote,
      johnJoseRole: jj?.role ?? "",
      people,
      sourceOrder: i + 1,
    });
  });
  return rows;
}

function parseTable(sectionId: string, type: PubType, prefix: string): PublicationRow[] {
  const pg = page("publications.html");
  const { $ } = pg;
  const out: PublicationRow[] = [];
  $(`section#${sectionId} tr, section[id='${sectionId}'] tr`).each((_, tr) => {
    const td = $(tr).children("td");
    const code = clean(td.eq(0).text());
    if (!new RegExp(`^${prefix}\\d+$`).test(code)) return;
    const year = Number(clean(td.eq(1).text()));

    // title cell: "title <br> authors"; book chapters carry the link in the title cell
    const titleCell = td.eq(2).clone();
    titleCell.find("img").remove();
    const titleHtml = (titleCell.html() ?? "").split(/<br\s*\/?>/i);
    const $t = (h: string) => clean(cheerio.load(`<x>${h}</x>`)("x").text());
    const title = $t(titleHtml[0] ?? "");
    const authors = $t(titleHtml.slice(1).join(" "));

    const venueCell = td.eq(3);
    const venue = clean(venueCell.text());
    const venueShort = (venue.match(/\[([^\]]+)\]/) || [])[1] ?? null;

    const anchors = td.find("a[href]").toArray().map((a) => ({
      text: clean($(a).text()),
      url: resolveHref($(a).attr("href"), pg.url),
      inVenue: venueCell.find(a).length > 0,
    }));
    // Anchors with an empty href exist for "PDF" - those resolve to null and are ignored.
    let doiUrl: string | null = null;
    let pdfUrl: string | null = null;
    const other: { text: string; url: string }[] = [];
    for (const a of anchors) {
      if (!a.url) continue;
      if (/^pdf$/i.test(a.text) || /\.pdf$/i.test(a.url)) pdfUrl ??= a.url;
      else if (/^doi$/i.test(a.text) || type === "BOOK_CHAPTER") doiUrl ??= a.url;
      else other.push({ text: a.text, url: a.url });
    }
    const doi = doiUrl ? (doiUrl.match(DOI_RE) || [])[0]?.replace(/\/(full|epdf|abstract)$/, "") ?? null : null;

    out.push({
      seedKey: `pub-${code}`,
      code,
      type,
      year,
      title,
      authors,
      venue,
      venueShort,
      doi,
      doiUrl,
      pdfLegacyPath: pdfUrl && isAssetUrl(pdfUrl) ? canonicalPath(pdfUrl) : null,
      pdfUrl,
      otherLinks: other,
      sourceOrder: out.length + 1,
    });
  });
  return out;
}

export function parsePublications(): PublicationRow[] {
  return [
    ...parseTable("BPub", "BOOK_CHAPTER", "B"),
    ...parseTable("JPub", "JOURNAL", "J"),
    ...parseTable("CPub", "CONFERENCE", "C"),
  ];
}

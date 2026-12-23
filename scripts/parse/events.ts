// Event / satellite page parser -> data/events.json
// The satellite pages (SPARC, INAE, TEQIP, GIAN, ISEA) are hand-written long-form pages, so they are
// read generically: the DOM is flattened into blocks, then grouped under the coloured headings.
import { page, loadPages, clean, resolveHref, canonicalPath, isAssetUrl, isPlaceholderUrl, slugify, type Link, type AnyNode, type CheerioAPI } from "./lib.ts";
import { parseWorkshops, parseDateRange, type WorkshopRow } from "./courses.ts";

export interface Block {
  type: "heading" | "text" | "bullet" | "row";
  text: string;
  links: Link[];
  images: string[]; // legacy paths
}

export interface EventSectionRow {
  heading: string;
  order: number;
  blocks: Block[];
}

export interface EventPageRow {
  canonical: string; // legacy page path, e.g. "sparc1.html"
  url: string;
  variants: string[];
  sections: EventSectionRow[];
  links: Link[]; // every distinct link on the page body
  assetPaths: string[]; // legacy paths of PDFs/images referenced from the body
}

export interface EventRow {
  seedKey: string;
  slug: string;
  title: string;
  kind: string;
  sponsor: string | null;
  year: number;
  dateText: string;
  startDate: string | null;
  endDate: string | null;
  dateNote: string | null;
  mode: string | null;
  summary: string | null;
  legacyPath: string | null; // primary legacy page
  childPages: string[]; // extra legacy pages that belong to this event (TEQIP-II sub pages, GIAN tourist ...)
  resources: Link[]; // links from the teaching table
  fromTeachingTable: boolean;
  archiveOnly: boolean; // true when the page is tourism/logistics rather than portfolio content
  sourceOrder: number;
  page: EventPageRow | null;
}

const BLOCK_TAGS = new Set(["p", "div", "ul", "ol", "table", "tbody", "thead", "tr", "h1", "h2", "h3", "h4", "h5", "h6", "section", "center", "hr", "blockquote", "form", "font"]);
// font is only block-ish when it is the coloured heading marker; handled separately.

function isHeadingFont($: CheerioAPI, el: AnyNode): boolean {
  const e = $(el);
  const color = (e.attr("color") ?? "").toLowerCase();
  return e.is("font") && color === "#ff2e4e" && /^\s*\S/.test(e.text()) && e.text().trim().length < 120;
}

export function extractBlocks(pg: ReturnType<typeof page>): Block[] {
  const { $ } = pg;
  const blocks: Block[] = [];
  let cur: Block = { type: "text", text: "", links: [], images: [] };
  let bullet = false;

  const flush = (forceType?: Block["type"]) => {
    const text = clean(cur.text);
    if (text || cur.images.length) {
      blocks.push({ ...cur, text, type: forceType ?? (bullet ? "bullet" : cur.type) });
    }
    cur = { type: "text", text: "", links: [], images: [] };
  };

  const walk = (node: AnyNode) => {
    if (node.type === "text") {
      cur.text += (node as unknown as { data: string }).data.replace(/\s+/g, " ");
      return;
    }
    if (node.type !== "tag") return;
    const el = $(node);
    const name = (node as unknown as { name: string }).name.toLowerCase();
    if (name === "script" || name === "style") return;
    if (name === "br") { flush(); return; }
    if (name === "img") {
      const src = resolveHref(el.attr("src")?.replace(/"+$/, ""), pg.url);
      if (src && !/new\.gif$/i.test(src) && !isPlaceholderUrl(src)) cur.images.push(canonicalPath(src));
      return;
    }
    if (isHeadingFont($, node)) {
      flush();
      const wasBullet = bullet;
      bullet = false;
      node.children.forEach(walk);
      flush("heading");
      bullet = wasBullet;
      return;
    }
    if (name === "a") {
      const url = resolveHref(el.attr("href"), pg.url);
      const before = cur.text.length;
      node.children.forEach(walk);
      if (url) cur.links.push({ text: clean(cur.text.slice(before)) || clean(el.text()), url });
      return;
    }
    if (name === "li") {
      flush();
      bullet = true;
      node.children.forEach(walk);
      flush("bullet");
      bullet = false;
      return;
    }
    if (name === "td" || name === "th") {
      if (clean(cur.text)) cur.text += " | ";
      node.children.forEach(walk);
      return;
    }
    const block = BLOCK_TAGS.has(name) && name !== "font";
    if (block) flush(name === "tr" ? "row" : undefined);
    node.children.forEach(walk);
    if (block) flush(name === "tr" ? "row" : undefined);
  };

  walk($("body").get(0)!);
  flush();

  // Drop the shared page header (logo, contact box, nav strip) - everything up to the nav line.
  const navAt = blocks.findIndex((b) => /MARS Lab Video/i.test(b.text));
  const rest = navAt >= 0 ? blocks.slice(navAt + 1) : blocks;
  // Tidy cell separators left by layout tables.
  return rest
    .map((b) => ({ ...b, text: b.text.replace(/^(\|\s*)+/, "").replace(/(\s*\|)+$/, "").replace(/\s*\|\s*\|\s*/g, " | ").trim() }))
    .filter((b) => b.text || b.images.length);
}

function group(blocks: Block[]): EventSectionRow[] {
  const sections: EventSectionRow[] = [];
  let cur: EventSectionRow = { heading: "Overview", order: 0, blocks: [] };
  for (const b of blocks) {
    if (b.type === "heading") {
      if (cur.blocks.length) sections.push(cur);
      cur = { heading: b.text.replace(/:$/, ""), order: sections.length + 1, blocks: [] };
    } else cur.blocks.push(b);
  }
  if (cur.blocks.length) sections.push(cur);
  sections.forEach((s, i) => (s.order = i + 1));
  return sections;
}

function parsePage(canonical: string): EventPageRow | null {
  const pg = loadPages().find((p) => p.canonical === canonical);
  if (!pg) return null;
  const blocks = extractBlocks(pg);
  const sections = group(blocks);
  const links = new Map<string, Link>();
  const assets = new Set<string>();
  for (const b of blocks) {
    for (const l of b.links) if (!links.has(l.url)) links.set(l.url, l);
    for (const l of b.links) if (isAssetUrl(l.url)) assets.add(canonicalPath(l.url));
    for (const i of b.images) assets.add(i);
  }
  return { canonical, url: pg.url, variants: pg.variants, sections, links: [...links.values()], assetPaths: [...assets] };
}

/** Pages that belong to a parent event, or are not portfolio content. */
const CHILD_PAGES: Record<string, string[]> = {
  "TEQIP/teqip_raca16.html": ["TEQIP/accomodation.html", "TEQIP/fin_supp.html", "TEQIP/updates.html", "TEQIP/contact.html"],
  "GIAN/gian2017.html": ["GIAN/tourist.html"],
};

const TOURISM_PAGES = new Set(["GIAN/tourist.html"]);

function modeOf(text: string): string | null {
  if (/\bonline\b|microsoft teams|virtual/i.test(text)) return /\bonsite|in[- ]person|venue of the course/i.test(text) ? "HYBRID" : "ONLINE";
  if (/venue|guest house|hostel|on campus|campus/i.test(text)) return "IN_PERSON";
  return null;
}

function makeSlug(w: WorkshopRow): string {
  const t = w.title
    .replace(/^(MHRD|TEQIP-[IV]+|DeitY-E&ICT Academy|ISEA Project Phase II|SERB-INAE)[^ ]*( sponsored| Sponsored)?\s*/i, "")
    .replace(/\b(International|Online|Certification|Workshop on|Course in|Course on)\b/gi, " ");
  let slug = slugify(t);
  if (slug.length > 55) slug = slug.slice(0, 55).replace(/-[^-]*$/, "");
  return `${w.year}-${slug}`;
}

export function parseEvents(): { events: EventRow[]; pages: EventPageRow[] } {
  const workshops = parseWorkshops();
  const pages: EventPageRow[] = [];
  const claimed = new Set<string>();
  const events: EventRow[] = [];

  const mk = (w: WorkshopRow): EventRow => {
    const pg = w.pagePath ? parsePage(w.pagePath) : null;
    if (pg) { pages.push(pg); claimed.add(pg.canonical); }
    const children = (w.pagePath && CHILD_PAGES[w.pagePath]) || [];
    for (const c of children) {
      const cp = parsePage(c);
      if (cp) { pages.push(cp); claimed.add(c); }
    }
    const slug = makeSlug(w);
    const overview = pg?.sections[0]?.blocks.find((b) => b.type === "text" && b.text.length > 80)?.text ?? null;
    return {
      seedKey: w.seedKey,
      slug,
      title: w.title,
      kind: w.kind,
      sponsor: w.sponsor,
      year: w.year,
      dateText: w.dateText,
      startDate: w.startDate,
      endDate: w.endDate,
      dateNote: w.dateNote,
      mode: pg ? modeOf(pg.sections.flatMap((s) => s.blocks.map((b) => b.text)).join(" ").slice(0, 6000)) : null,
      summary: overview ? overview.slice(0, 400) : null,
      legacyPath: w.pagePath,
      childPages: children,
      resources: w.resources,
      fromTeachingTable: true,
      archiveOnly: false,
      sourceOrder: w.sourceOrder,
      page: pg,
    };
  };
  events.push(...workshops.map(mk));

  // Pages with content that the teaching table does not list (e.g. inae2): create an event, flagged.
  for (const pg of loadPages()) {
    if (claimed.has(pg.canonical) || pg.canonical === "" || /^(news|publications|teaching|students)\.html$/.test(pg.canonical)) continue;
    const ep = parsePage(pg.canonical);
    if (!ep) continue;
    pages.push(ep);
    claimed.add(pg.canonical);
    if (pg.canonical === "inae2.html") {
      const { start, end } = parseDateRange("28 February - 01 March, 2025");
      events.push({
        seedKey: "workshop-extra-inae2",
        slug: "2025-skill-enhancement-workshop-teaching-research",
        title: "Skill Enhancement Workshop in Teaching and Research",
        kind: "INAE_WORKSHOP",
        sponsor: "SERB-INAE",
        year: 2025,
        dateText: "28.02.2025 - 01.03.2025",
        startDate: start,
        endDate: end,
        dateNote: "Not in the teaching.html workshop table; title and dates taken from news item dated 10.12.2024. Owner to confirm.",
        mode: "IN_PERSON",
        summary: ep.sections[0]?.blocks.find((b) => b.text.length > 80)?.text.slice(0, 400) ?? null,
        legacyPath: pg.canonical,
        childPages: [],
        resources: [],
        fromTeachingTable: false,
        archiveOnly: false,
        sourceOrder: events.length + 1,
        page: ep,
      });
    }
  }
  // any remaining unclaimed page is reported by run.ts as unmapped.
  for (const e of events) if (e.legacyPath && TOURISM_PAGES.has(e.legacyPath)) e.archiveOnly = true;
  return { events, pages };
}

export { TOURISM_PAGES, CHILD_PAGES };

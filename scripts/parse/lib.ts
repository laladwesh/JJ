// Shared helpers for the page parsers. Everything reads from raw/ (source of truth).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as cheerio from "cheerio";
import type { CheerioAPI, Cheerio } from "cheerio";
import type { AnyNode, Element } from "domhandler";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const RAW = path.join(ROOT, "raw");
export const DATA = path.join(ROOT, "data");
export const REPORTS = path.join(ROOT, "reports");
export const SITE_BASE = "https://www.iitg.ac.in/johnjose/";

/** Canonical legacy path: "" for home, "news.html", "SPARC1/x.pdf", etc. */
export function canonicalPath(url: string): string {
  let p: string;
  try {
    p = new URL(url, SITE_BASE).pathname;
  } catch {
    return url;
  }
  p = decodeURIComponent(p);
  const i = p.toLowerCase().indexOf("/johnjose/");
  p = i >= 0 ? p.slice(i + "/johnjose/".length) : p.replace(/^\//, "");
  if (p === "index.html") p = "";
  return p;
}

/** Same naming rule crawl.mjs used for raw/ files (see crawl.mjs: rawFileName). */
export function legacyRawName(url: string): string {
  const name = url.replace("/johnjose/", "").replace(/[^\w.-]/g, "_");
  return name.endsWith(".html") ? name : `${name}.html`;
}

export interface Page {
  url: string;
  canonical: string;
  rawFile: string;
  variants: string[];
  $: CheerioAPI;
}

/** Raw HTML with known markup typos repaired (e.g. href=""url"" -> href="url"). */
function readRaw(file: string): string {
  return fs.readFileSync(file, "utf8").replace(/href=""([^"]*)""/g, (_m, u) => `href="${u}"`);
}

let cache: Page[] | null = null;

/** Loads every scraped page once, deduplicated by canonical path (https preferred). */
export function loadPages(): Page[] {
  if (cache) return cache;
  const inv = JSON.parse(fs.readFileSync(path.join(ROOT, "inventory.json"), "utf8"));
  const byCanon = new Map<string, Page>();
  for (const p of inv.pages as { url: string; error?: string }[]) {
    if (p.error) continue;
    const file = path.join(RAW, legacyRawName(p.url));
    if (!fs.existsSync(file)) continue;
    const canonical = canonicalPath(p.url);
    const existing = byCanon.get(canonical);
    if (existing) {
      existing.variants.push(p.url);
      if (p.url.startsWith("https:") && !existing.url.startsWith("https:")) {
        existing.url = p.url;
        existing.rawFile = path.basename(file);
        existing.$ = cheerio.load(readRaw(file));
      }
      continue;
    }
    byCanon.set(canonical, {
      url: p.url,
      canonical,
      rawFile: path.basename(file),
      variants: [p.url],
      $: cheerio.load(readRaw(file)),
    });
  }
  cache = [...byCanon.values()];
  return cache;
}

export function page(canonical: string): Page {
  const p = loadPages().find((x) => x.canonical === canonical);
  if (!p) throw new Error(`page not found in scrape: ${canonical}`);
  return p;
}

export function clean(s: string | undefined | null): string {
  return (s ?? "").replace(/[ \s]+/g, " ").trim();
}

/** Lines of text in a node: only <br>/<li> start a new line; source newlines are plain whitespace. */
export function textLines($: CheerioAPI, el: Cheerio<AnyNode>): string[] {
  const c = el.clone();
  c.find("br").replaceWith("\u0001");
  c.find("li").each((_, li) => {
    $(li).prepend("\u0001");
  });
  return c
    .text()
    .split("\u0001")
    .map(clean)
    .filter(Boolean);
}

export function resolveHref(href: string | undefined, base: string): string | null {
  if (!href) return null;
  const h = href.trim();
  if (!h || h.startsWith("#") || h.startsWith("javascript:")) return null;
  try {
    return new URL(h, base).toString();
  } catch {
    return null;
  }
}

export interface Link {
  text: string;
  url: string;
}

export function linksIn($: CheerioAPI, el: Cheerio<AnyNode>, base: string): Link[] {
  const out: Link[] = [];
  el.find("a[href]").each((_, a) => {
    const url = resolveHref($(a).attr("href"), base);
    if (url) out.push({ text: clean($(a).text()), url });
  });
  return out;
}

export function isAssetUrl(u: string): boolean {
  return /\.(pdf|jpe?g|png|gif|jfif|docx?|pptx?|zip)(\?|$)/i.test(u);
}

/** "xx/" style placeholders in the scrape are not real links. */
export function isPlaceholderUrl(u: string): boolean {
  return /\/johnjose\/xx\/?$/i.test(u) || /\/xx(\.jpg)?$/i.test(u);
}

export function writeJson(name: string, data: unknown) {
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(path.join(DATA, name), JSON.stringify(data, null, 2) + "\n");
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const MONTHS: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7,
  august: 8, september: 9, october: 10, november: 11, december: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

export function isoDate(y: number, m: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

export type { CheerioAPI, Cheerio, Element, AnyNode };

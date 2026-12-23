import type { Metadata } from "next";
import { abs, INDEXABLE, SITE_ROOT } from "./site";

export const SITE_NAME = "John Jose";
export const SUFFIX = " | John Jose, IIT Guwahati";
export const IITG = { name: "Indian Institute of Technology Guwahati", url: "https://www.iitg.ac.in/" };
export const CSE = { name: "Department of Computer Science and Engineering, Indian Institute of Technology Guwahati", url: "https://www.iitg.ac.in/cse/" };
export const ADDRESS = { "@type": "PostalAddress", addressLocality: "Guwahati", addressRegion: "Assam", addressCountry: "IN" };
export const CARD = "/og/john-jose-card.png"; // 1200x630 text card generated for the site, see public/og/

export const pageTitle = (page: string) => `${page}${SUFFIX}`;
/** Trim to a word boundary at or under `max`, ending with an ellipsis if cut. */
export function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  const head = s.slice(0, max - 1), wordEnds = /\s/.test(s[max - 1] ?? " ");
  const cut = (wordEnds ? head : head.replace(/\s+\S*$/, "")).replace(/[\s,;:.-]+$/, "");
  return cut + "…";
}
/** Distinctive page part of an event title: drops the sponsor boilerplate, adds the year so repeated courses stay unique, fits 34 characters. */
export function eventTitlePart(title: string, year: number): string {
  const core = title.replace(/^.*?\bsponsored\s+/i, "")
    .replace(/^SPARC International (Online )?Workshop on\s+/i, "SPARC: ").replace(/^NPTEL-Online Certification Course in\s+/i, "NPTEL: ")
    .replace(/^GIAN course in\s+/i, "GIAN: ").replace(/^(Workshop on|short term course in)\s+/i, "").replace(/^./, (c) => c.toUpperCase());
  const tail = `, ${year}`;
  return core.length + tail.length <= 34 ? core + tail : clip(core, 34 - tail.length) + tail;
}
/** Build a description of 150–160 characters: `core`, extended with `fillers` while it is short, clipped if long. */
export function fit(core: string, fillers: string[] = []): string {
  let s = core;
  for (const f of fillers) { if (s.length >= 150) break; s = `${s} ${f}`; }
  return clip(s, 160);
}

type Img = { url: string; width?: number; height?: number; alt: string };
export const cardImage: Img = { url: abs(CARD), width: 1200, height: 630, alt: "John Jose, Professor, Department of Computer Science and Engineering, Indian Institute of Technology Guwahati" };

export function pageMeta(o: { title: string; description: string; path: string; image?: Img; type?: "website" | "article"; published?: string | null; noindex?: boolean }): Metadata {
  const url = abs(o.path), image = o.image ?? cardImage;
  const index = INDEXABLE && !o.noindex;
  return {
    title: { absolute: o.title },
    description: o.description,
    alternates: { canonical: url },
    robots: { index, follow: index },
    openGraph: {
      type: o.type ?? "website", siteName: SITE_NAME, title: o.title, description: o.description, url, locale: "en_IN",
      images: [{ url: image.url, ...(image.width ? { width: image.width, height: image.height } : {}), alt: image.alt }],
      ...(o.type === "article" && o.published ? { publishedTime: o.published } : {}),
    },
    twitter: { card: "summary_large_image", title: o.title, description: o.description, images: [{ url: image.url, alt: image.alt }] },
  };
}

/** Remove null / empty values so the JSON-LD never carries empty fields. */
export function clean<T>(v: T): T | undefined {
  if (Array.isArray(v)) { const a = v.map(clean).filter((x) => x !== undefined); return (a.length ? a : undefined) as T | undefined; }
  if (v && typeof v === "object") {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) { const c = clean(x); if (c !== undefined) o[k] = c; }
    return (Object.keys(o).length ? o : undefined) as T | undefined;
  }
  if (v === null || v === undefined || v === "") return undefined;
  return v;
}
export const jsonLdString = (graph: unknown[]) =>
  JSON.stringify(clean({ "@context": "https://schema.org", "@graph": graph }) ?? {}).replace(/</g, "\\u003c");

export function breadcrumb(items: [name: string, path: string][]) {
  return { "@type": "BreadcrumbList", itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(path) })) };
}
export const HOME_CRUMB: [string, string] = ["Home", "/"];
export { SITE_ROOT };

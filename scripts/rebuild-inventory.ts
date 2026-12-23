// Offline: rebuild inventory.json from raw/ with per-page link lists (crawl.mjs logged "undefined links").
import fs from "node:fs"; import path from "node:path";
import * as cheerio from "cheerio";
import { ROOT, RAW, legacyRawName, canonicalPath, resolveHref, clean } from "./parse/lib.ts";
const old = JSON.parse(fs.readFileSync(path.join(ROOT, "inventory.json"), "utf8"));
const pages = old.pages.map((p: any) => {
  if (p.error) return p;
  const f = path.join(RAW, legacyRawName(p.url));
  if (!fs.existsSync(f)) return p;
  const $ = cheerio.load(fs.readFileSync(f, "utf8").replace(/href=""([^"]*)""/g, 'href="$1"'));
  const links = $("a[href]").map((_, a) => ({ text: clean($(a).text()), href: resolveHref($(a).attr("href"), p.url) })).get().filter((l) => l.href);
  return { ...p, canonical: canonicalPath(p.url), links, linkCount: links.length };
});
fs.writeFileSync(path.join(ROOT, "inventory.json"), JSON.stringify({ ...old, rebuiltAt: new Date().toISOString(), pages }, null, 2));
console.log(pages.map((p: any) => `${p.url} ${p.linkCount}`).join("\n"));

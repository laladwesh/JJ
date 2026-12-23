// Crawl the John Jose portfolio and save raw HTML plus an inventory.
// Run from a machine that can reach www.iitg.ac.in (Node 18+, no dependencies):
//   node crawl.mjs
// Output:
//   raw/<page>.html        raw HTML of every HTML page found under /johnjose/
//   inventory.json         per page: title, headings, table count, links
//   assets.csv             every PDF and image linked from the pages
//   external_links.csv     every link leaving the site

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const START = "https://www.iitg.ac.in/johnjose/";
const SCOPE = "/johnjose/";
const OUT = process.cwd();
const RAW = path.join(OUT, "raw");
const ASSETS = path.join(OUT, "assets");
const DELAY_MS = 1500; // be polite: one request every 1.5 s
const DOWNLOAD_ASSETS = process.argv.includes("--download-assets");

// Known entry points from the inventory. The crawler also follows every link
// it finds on the same path, so these only make sure nothing is missed.
const SEEDS = [
  "https://www.iitg.ac.in/johnjose/",
  "http://www.iitg.ac.in/johnjose/index.html",
  "http://www.iitg.ac.in/johnjose/news.html",
  "http://www.iitg.ac.in/johnjose/publications.html",
  "http://www.iitg.ac.in/johnjose/teaching.html",
  "http://www.iitg.ac.in/johnjose/students.html",
  "https://www.iitg.ac.in/johnjose/sparc1.html",
  "https://www.iitg.ac.in/johnjose/sparc2.html",
  "https://www.iitg.ac.in/johnjose/sparc3.html",
  "https://www.iitg.ac.in/johnjose/sparc4.html",
  "https://www.iitg.ac.in/johnjose/sparc5.html",
  "https://www.iitg.ac.in/johnjose/sparc6.html",
  "https://www.iitg.ac.in/johnjose/inae.html",
  "https://www.iitg.ac.in/johnjose/inae2.html",
  "http://www.iitg.ac.in/johnjose/teqip3.html",
  "http://www.iitg.ac.in/johnjose/teqip3b.html",
  "https://www.iitg.ac.in/johnjose/TEQIP/teqip_raca16.html",
  "http://www.iitg.ac.in/johnjose/isea_ahs.html",
  "http://www.iitg.ac.in/johnjose/GIAN/gian2017.html",
];

const seen = new Set();
const queue = [...SEEDS];
const pages = [];
const assets = new Map();
const external = new Map();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function normalise(href, base) {
  try {
    const u = new URL(href, base);
    u.hash = "";
    return u.toString();
  } catch {
    return null;
  }
}

function decode(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extract(html, url) {
  const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "");
  const headings = [...html.matchAll(/<h([1-4])[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({
    level: Number(m[1]),
    text: decode(m[2]),
  }));
  const tableCount = (html.match(/<table/gi) || []).length;
  const links = [...html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)].map(
    (m) => ({ href: normalise(m[1], url), text: decode(m[2]) })
  );
  const images = [...html.matchAll(/<img\b[^>]*src=["']([^"']+)["']/gi)].map((m) =>
    normalise(m[1], url)
  );
  return { title, headings, tableCount, links, images };
}

function csvCell(v) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function fetchText(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "portfolio-migration-crawler (contact: site owner)" },
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

await mkdir(RAW, { recursive: true });

while (queue.length) {
  const url = queue.shift();
  if (!url || seen.has(url)) continue;
  seen.add(url);

  let html;
  try {
    html = await fetchText(url);
  } catch (err) {
    console.error(`FAILED ${url}: ${err.message}`);
    pages.push({ url, error: err.message });
    await sleep(DELAY_MS);
    continue;
  }

  const name = url.replace(SCOPE, "").replace(/[^\w.-]/g, "_") || "index.html";
  await writeFile(path.join(RAW, name.endsWith(".html") ? name : `${name}.html`), html);

  const info = extract(html, url);
  pages.push({ url, ...info, linkCount: info.links.length }); // links are kept per page

  for (const l of info.links) {
    if (!l.href) continue;
    if (!seen.has(l.href)) l.href = l.href.replace(/^http:/, "https:").replace(/\/index\.html$/, "/"); // dedupe http/https and index.html
    const isAsset = /\.(pdf|jpg|jpeg|png|gif|jfif|doc|docx|ppt|pptx|zip)$/i.test(l.href);
    const onSite = new URL(l.href).host.endsWith("iitg.ac.in");
    if (isAsset) {
      assets.set(l.href, { url: l.href, linkedFrom: url, text: l.text });
    } else if (!onSite || !new URL(l.href).pathname.startsWith(SCOPE)) {
      if (!external.has(l.href)) external.set(l.href, { url: l.href, linkedFrom: url, text: l.text });
    } else if (/\.html?$|\/$/i.test(new URL(l.href).pathname)) {
      if (!seen.has(l.href)) queue.push(l.href);
    }
  }
  for (const img of info.images) {
    if (img && !assets.has(img)) assets.set(img, { url: img, linkedFrom: url, text: "(img)" });
  }

  console.log(`ok ${url} (${info.links.length} links, ${info.tableCount} tables)`); // was info.linkCount (undefined)
  await sleep(DELAY_MS);
}

await writeFile(
  path.join(OUT, "inventory.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), pages }, null, 2)
);

const csv = (rows, cols) =>
  [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\n");

await writeFile(
  path.join(OUT, "assets.csv"),
  csv([...assets.values()], ["url", "linkedFrom", "text"])
);

const missingAssets = [];
if (DOWNLOAD_ASSETS) {
  await mkdir(ASSETS, { recursive: true });
  for (const a of assets.values()) {
    if (!/\.(pdf|jpe?g|png|gif|jfif)$/i.test(a.url)) continue;
    try {
      const res = await fetch(a.url, {
        headers: { "User-Agent": "portfolio-migration-crawler (contact: site owner)" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const name = decodeURIComponent(new URL(a.url).pathname.split("/").pop());
      await writeFile(path.join(ASSETS, name), Buffer.from(await res.arrayBuffer()));
      console.log(`asset ${name}`);
    } catch (err) {
      console.error(`asset FAILED ${a.url}: ${err.message}`);
      missingAssets.push({ url: a.url, error: err.message });
    }
    await sleep(DELAY_MS);
  }
}
await writeFile(
  path.join(OUT, "external_links.csv"),
  csv([...external.values()], ["url", "linkedFrom", "text"])
);

console.log(
  `\nDone. ${pages.filter((p) => !p.error).length} pages, ${assets.size} assets, ${external.size} external links.`
);
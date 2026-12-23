// Site-wide URL and indexing settings. Everything absolute is built from these env vars (set in .env.local / the build environment).
//   NEXT_PUBLIC_SITE_URL   origin (and optionally the folder) the site is served from, e.g. https://jjsir.avinashgupta.in
//                          or, finally, https://www.iitg.ac.in/johnjose
//   NEXT_PUBLIC_BASE_PATH  "/johnjose" when served from that folder
//   NEXT_PUBLIC_ROBOTS     "index" to allow search engines; anything else (default "noindex") keeps the site out of them
const rawSite = (process.env.NEXT_PUBLIC_SITE_URL || "https://jjsir.avinashgupta.in").replace(/\/+$/, "");
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");

/** Root of the site as a URL. The base path is added unless SITE_URL already ends with it (so both
 *  SITE_URL=https://www.iitg.ac.in/johnjose and SITE_URL=https://host + BASE_PATH=/johnjose give the same URLs). */
export const SITE_ROOT = BASE_PATH && !rawSite.endsWith(BASE_PATH) ? rawSite + BASE_PATH : rawSite;
export const SITE_ORIGIN = new URL(SITE_ROOT).origin;
export const INDEXABLE = (process.env.NEXT_PUBLIC_ROBOTS ?? "noindex").trim().toLowerCase() === "index";

/** Absolute URL for a site path such as "/news/" or "/files/Images/John_2020.jpg". */
export const abs = (p: string) => SITE_ROOT + (p.startsWith("/") ? p : "/" + p);

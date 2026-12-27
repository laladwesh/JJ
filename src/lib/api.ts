// Everything the browser needs to reach the backend and to build URLs under the site's base path.
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const API = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");

/** Prefix site-internal URLs with the base path; routes get a trailing slash (the export uses trailingSlash). External URLs pass through. */
export function href(u: string | null | undefined): string {
  if (!u) return "#";
  if (/^(https?:|mailto:|#)/i.test(u)) return u;
  if (/^files\//i.test(u)) u = "/" + u; // tolerate a missing leading slash on file links
  if (!u.startsWith("/") || u.startsWith("//")) return "#";
  const [pathPart, rest = ""] = u.split(/(?=[?#])/);
  const isFile = /\.[A-Za-z0-9]{2,5}$/.test(pathPart);
  const p = isFile || pathPart.endsWith("/") ? pathPart : pathPart + "/";
  return BASE + p + rest;
}
export const isExternal = (u: string) => /^https?:/i.test(u);
export const apiUrl = (p: string) => `${API}/api${p}`;

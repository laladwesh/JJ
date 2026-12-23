// Static export: `npm run build` writes a fully static site to out/ (no server at runtime).
// Set NEXT_PUBLIC_BASE_PATH="/johnjose" when the site is served from that folder; leave empty at a domain root.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
/** @type {import('next').NextConfig} */
export default {
  output: "export",
  // BUILD_DIR lets you build somewhere else while `next dev` is running (it locks .next); also becomes the export folder.
  ...(process.env.BUILD_DIR ? { distDir: process.env.BUILD_DIR } : {}),
  trailingSlash: true,
  ...(basePath ? { basePath } : {}),
  images: { unoptimized: true },
  poweredByHeader: false,
  reactStrictMode: true,
};

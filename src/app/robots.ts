import type { MetadataRoute } from "next";
import { abs, INDEXABLE } from "@/lib/site";
export const dynamic = "force-static";

// NEXT_PUBLIC_ROBOTS=index  -> allow everything; anything else (staging) -> disallow everything. The sitemap is always listed.
// Note: crawlers only read robots.txt at the host root; under /johnjose/ it is informational, the per-page meta robots is what applies.
export default function robots(): MetadataRoute.Robots {
  return { rules: INDEXABLE ? { userAgent: "*", allow: "/" } : { userAgent: "*", disallow: "/" }, sitemap: abs("/sitemap.xml") };
}

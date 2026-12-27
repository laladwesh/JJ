import type { MetadataRoute } from "next";
import { abs, INDEXABLE } from "@/lib/site";
import { allEvents, load } from "@/lib/seo-data";
export const dynamic = "force-static";

/** Every indexable page. Redirect stubs and the 404 page are not listed. Empty while the site is noindex (staging). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!INDEXABLE) return [];
  const { latestNewsDate } = load();
  const news = latestNewsDate ? new Date(latestNewsDate + "T00:00:00Z") : undefined;
  const pages: MetadataRoute.Sitemap = [
    { url: abs("/"), lastModified: news, changeFrequency: "monthly", priority: 1 },
    { url: abs("/publications/"), changeFrequency: "monthly", priority: 0.9 },
    { url: abs("/projects/"), changeFrequency: "monthly", priority: 0.8 },
    { url: abs("/students/"), changeFrequency: "yearly", priority: 0.7 },
    { url: abs("/courses/"), changeFrequency: "yearly", priority: 0.7 },
    { url: abs("/news/"), lastModified: news, changeFrequency: "monthly", priority: 0.8 },
    { url: abs("/events/"), changeFrequency: "yearly", priority: 0.6 },
  ];
  const events: MetadataRoute.Sitemap = (await allEvents()).map((e) => {
    const when = e.endDate ?? e.startDate; // the event's own date, where the data has one
    return { url: abs(`/events/${e.slug}/`), lastModified: when ? new Date(when + "T00:00:00Z") : undefined, changeFrequency: "yearly" as const, priority: 0.5 };
  });
  return [...pages, ...events];
}

import fs from "node:fs";
import path from "node:path";
import EventView from "@/views/EventView";

export const dynamicParams = false; // static export: only slugs known at build time get a page

/** Slugs come from the live API when reachable (so new events get pages), merged with the seeded data/events.json. */
export async function generateStaticParams() {
  const slugs = new Set<string>();
  try {
    const f = path.join(process.cwd(), "data", "events.json");
    for (const e of JSON.parse(fs.readFileSync(f, "utf8"))) slugs.add(e.slug);
  } catch { /* data/ not present */ }
  const api = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
  if (api) {
    try {
      const rows = await (await fetch(`${api}/api/events`, { signal: AbortSignal.timeout(8000) })).json();
      for (const e of rows) slugs.add(e.slug);
    } catch { console.warn("generateStaticParams: API not reachable, using data/events.json only"); }
  }
  return [...slugs].map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  await params;
  return { title: "Event archive" };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <EventView slug={(await params).slug} />;
}

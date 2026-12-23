import type { Metadata } from "next";
import { notFound } from "next/navigation";
import EventView from "@/views/EventView";
import JsonLd from "@/components/JsonLd";
import { allEvents } from "@/lib/seo-data";
import { pageMeta, pageTitle, fit, clip, eventTitlePart, breadcrumb, HOME_CRUMB } from "@/lib/seo";
import { eventLd } from "@/lib/event-ld";

export const dynamicParams = false; // static export: only events known at build time get a page

export async function generateStaticParams() { return (await allEvents()).map((e) => ({ slug: e.slug })); }

type P = { params: Promise<{ slug: string }> };
const find = async (p: P["params"]) => { const slug = (await p).slug; return (await allEvents()).find((e) => e.slug === slug); };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const e = await find(params);
  if (!e) return { robots: { index: false } };
  const when = e.dateText ? ` (${e.dateText})` : "";
  return pageMeta({
    title: pageTitle(eventTitlePart(e.title, e.year)),
    description: fit(`${clip(e.title, 90)}${when}${e.sponsor ? `, supported by ${e.sponsor}` : ""}. Archive page of a past event coordinated by John Jose at IIT Guwahati.`,
      ["Details, programme and resources are kept here for reference.", "Contact details on the page may no longer be valid."]),
    path: `/events/${e.slug}/`, type: "article", published: e.startDate,
  });
}

export default async function Page({ params }: P) {
  const e = await find(params);
  if (!e) notFound();
  return (
    <>
      <JsonLd graph={[breadcrumb([HOME_CRUMB, ["Events", "/events/"], [clip(e.title, 70), `/events/${e.slug}/`]]), eventLd(e)]} />
      <EventView slug={e.slug} initialTitle={e.title} />
    </>
  );
}

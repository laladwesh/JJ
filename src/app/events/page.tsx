import type { Metadata } from "next";
import EventsView from "@/views/EventsView";
import JsonLd from "@/components/JsonLd";
import { allEvents, load } from "@/lib/seo-data";
import { pageMeta, pageTitle, fit, breadcrumb, HOME_CRUMB } from "@/lib/seo";
import { eventLd } from "@/lib/event-ld";

const { counts: c } = load();
export const metadata: Metadata = pageMeta({
  title: pageTitle("Workshops and Events Archive"),
  description: fit(`Archive of ${c.events} workshops, training programmes, courses and conferences organised or coordinated by John Jose at IIT Guwahati, with programmes and resources.`,
    ["Listed by year."]),
  path: "/events/",
});
export default async function Page() {
  const events = await allEvents();
  const list = { "@type": "ItemList", name: "Workshops and events", numberOfItems: events.length, itemListElement: events.map((e, i) => ({ "@type": "ListItem", position: i + 1, item: eventLd(e) })) };
  return <><JsonLd graph={[breadcrumb([HOME_CRUMB, ["Events", "/events/"]]), list]} /><EventsView /></>;
}

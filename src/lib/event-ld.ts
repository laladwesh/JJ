import type { Ev } from "./seo-data";
import { abs } from "./site";
import { ADDRESS, CSE, IITG } from "./seo";

/** schema.org Event for an archive page. Dates only when the data has them; location is IIT Guwahati (all events were held there or online by it). */
export function eventLd(e: Ev) {
  const url = abs(`/events/${e.slug}/`);
  const place = { "@type": "Place", name: IITG.name, address: ADDRESS };
  const virtual = { "@type": "VirtualLocation", url };
  const mode = e.mode === "ONLINE"
    ? { eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode", location: virtual }
    : e.mode === "HYBRID" ? { eventAttendanceMode: "https://schema.org/MixedEventAttendanceMode", location: [place, virtual] }
    : e.mode === "IN_PERSON" ? { eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", location: place }
    : { location: place };
  return {
    "@type": "Event", name: e.title, url, startDate: e.startDate ?? undefined, endDate: e.endDate ?? undefined, ...mode,
    eventStatus: "https://schema.org/EventScheduled", inLanguage: "en",
    organizer: { "@type": "Organization", ...CSE },
    sponsor: e.sponsor ? { "@type": "Organization", name: e.sponsor } : undefined,
  };
}

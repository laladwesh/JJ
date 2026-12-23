import type { Metadata } from "next";
import ResearchView from "@/views/ResearchView";
import JsonLd from "@/components/JsonLd";
import { load } from "@/lib/seo-data";
import { abs } from "@/lib/site";
import { pageMeta, pageTitle, fit, breadcrumb, HOME_CRUMB } from "@/lib/seo";

const { pubs, projects, counts: c } = load();
export const metadata: Metadata = pageMeta({
  title: pageTitle("Research and Publications"),
  description: fit(`Research by John Jose at IIT Guwahati: ${c.projects} funded projects and ${c.publications} publications, including ${c.journals} journal articles, ${c.conferences} conference papers and ${c.chapters} book chapter.`,
    ["Browse by type and year."]),
  path: "/research/",
});

const names = (s: string) => s.split(/\s*,\s*(?:and\s+)?|\s+and\s+/).map((x) => x.trim()).filter(Boolean);
export default function Page() {
  const articles = pubs.filter((p) => p.type !== "BOOK_CHAPTER").map((p, i) => ({
    "@type": "ListItem", position: i + 1,
    item: {
      "@type": "ScholarlyArticle", name: p.title, datePublished: String(p.year), author: names(p.authors).map((n) => ({ "@type": "Person", name: n })),
      isPartOf: p.type === "JOURNAL" ? { "@type": "Periodical", name: p.venueShort || p.venue } : { "@type": "CreativeWork", name: p.venueShort || p.venue },
      identifier: p.doi ? { "@type": "PropertyValue", propertyID: "DOI", value: p.doi } : undefined, sameAs: p.doiUrl ?? undefined,
    },
  }));
  const research = projects.map((x, i) => ({
    "@type": "ListItem", position: i + 1,
    item: { "@type": "ResearchProject", name: x.title, funder: { "@type": "Organization", name: x.agency }, startDate: x.startDate ?? undefined, endDate: x.endDate ?? undefined },
  }));
  return (
    <>
      <JsonLd graph={[
        breadcrumb([HOME_CRUMB, ["Research", "/research/"]]),
        { "@type": "ItemList", "@id": abs("/research/") + "#projects", name: "Funded research projects", numberOfItems: research.length, itemListElement: research },
        { "@type": "ItemList", "@id": abs("/research/") + "#publications", name: "Journal and conference publications", numberOfItems: articles.length, itemListElement: articles },
      ]} />
      <ResearchView />
    </>
  );
}

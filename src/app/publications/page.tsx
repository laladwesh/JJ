import type { Metadata } from "next";
import PublicationsView from "@/views/PublicationsView";
import JsonLd from "@/components/JsonLd";
import { load } from "@/lib/seo-data";
import { abs } from "@/lib/site";
import { pageMeta, pageTitle, fit, breadcrumb, HOME_CRUMB } from "@/lib/seo";

const { pubs, counts: c } = load();
export const metadata: Metadata = pageMeta({
  title: pageTitle("Publications, Journals and Papers"),
  description: fit(`Publications by John Jose at IIT Guwahati: ${c.publications} papers, including ${c.journals} journal articles, ${c.conferences} conference papers and ${c.chapters} book chapter.`,
    ["Browse by type and year, with DOI and PDF links."]),
  path: "/publications/",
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
  return (
    <>
      <JsonLd graph={[
        breadcrumb([HOME_CRUMB, ["Publications", "/publications/"]]),
        { "@type": "ItemList", "@id": abs("/publications/") + "#publications", name: "Journal and conference publications", numberOfItems: articles.length, itemListElement: articles },
      ]} />
      <PublicationsView />
    </>
  );
}

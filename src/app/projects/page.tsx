import type { Metadata } from "next";
import ProjectsView from "@/views/ProjectsView";
import JsonLd from "@/components/JsonLd";
import { load } from "@/lib/seo-data";
import { abs } from "@/lib/site";
import { pageMeta, pageTitle, fit, breadcrumb, HOME_CRUMB } from "@/lib/seo";

const { projects, counts: c } = load();
export const metadata: Metadata = pageMeta({
  title: pageTitle("Funded Research Projects"),
  description: fit(`Funded research projects led by John Jose at IIT Guwahati: ${c.projects} projects with sponsoring agencies, periods and status.`,
    ["Multicore architecture, interconnects and secure systems."]),
  path: "/projects/",
});

export default function Page() {
  const research = projects.map((x, i) => ({
    "@type": "ListItem", position: i + 1,
    item: { "@type": "ResearchProject", name: x.title, funder: { "@type": "Organization", name: x.agency }, startDate: x.startDate ?? undefined, endDate: x.endDate ?? undefined },
  }));
  return (
    <>
      <JsonLd graph={[
        breadcrumb([HOME_CRUMB, ["Projects", "/projects/"]]),
        { "@type": "ItemList", "@id": abs("/projects/") + "#projects", name: "Funded research projects", numberOfItems: research.length, itemListElement: research },
      ]} />
      <ProjectsView />
    </>
  );
}

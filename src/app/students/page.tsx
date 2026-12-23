import type { Metadata } from "next";
import StudentsView from "@/views/StudentsView";
import JsonLd from "@/components/JsonLd";
import { load } from "@/lib/seo-data";
import { pageMeta, pageTitle, fit, breadcrumb, HOME_CRUMB } from "@/lib/seo";

const { counts: c } = load();
export const metadata: Metadata = pageMeta({
  title: pageTitle("Students, Team and Alumni"),
  description: fit(`The MARS Lab team of John Jose at IIT Guwahati: ${c.current} current members and alumni: ${c.postdoc} post-doctoral, ${c.phd} Ph.D., ${c.mtech} M.Tech. and ${c.btech} B.Tech. students.`,
    ["Topics, theses and careers."]),
  path: "/students/",
});
export default function Page() { return <><JsonLd graph={[breadcrumb([HOME_CRUMB, ["Students", "/students/"]])]} /><StudentsView /></>; }

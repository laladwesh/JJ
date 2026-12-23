import type { Metadata } from "next";
import CoursesView from "@/views/CoursesView";
import JsonLd from "@/components/JsonLd";
import { load } from "@/lib/seo-data";
import { abs } from "@/lib/site";
import { pageMeta, pageTitle, fit, breadcrumb, HOME_CRUMB, IITG } from "@/lib/seo";

const { courses, counts: c } = load();
export const metadata: Metadata = pageMeta({
  title: pageTitle("Courses and Teaching by Year"),
  description: fit(`Courses taught by John Jose at IIT Guwahati, listed by year from ${c.firstCourseYear} to ${c.lastCourseYear}: ${c.courses} course offerings with term, course code and level.`,
    ["B.Tech., M.Tech. and Ph.D."]),
  path: "/courses/",
});
export default function Page() {
  const list = { "@type": "ItemList", name: "Courses taught by John Jose", numberOfItems: courses.length,
    itemListElement: courses.map((x, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "Course", name: x.title, courseCode: x.code, educationalLevel: x.level, temporalCoverage: String(x.year), provider: { "@type": "CollegeOrUniversity", ...IITG }, url: abs("/courses/") } })) };
  return <><JsonLd graph={[breadcrumb([HOME_CRUMB, ["Courses", "/courses/"]]), list]} /><CoursesView /></>;
}

import type { Metadata } from "next";
import NewsView from "@/views/NewsView";
import JsonLd from "@/components/JsonLd";
import { load } from "@/lib/seo-data";
import { pageMeta, pageTitle, fit, breadcrumb, HOME_CRUMB } from "@/lib/seo";

const { counts } = load();
export const metadata: Metadata = pageMeta({
  title: pageTitle("News, Awards and Announcements"),
  description: fit(`News from John Jose's MARS Lab at IIT Guwahati: ${counts.news} items on awards, accepted papers, talks and visits, appointments and student achievements.`,
    ["Filter by category or year."]),
  path: "/news/",
});
export default function Page() { return <><JsonLd graph={[breadcrumb([HOME_CRUMB, ["News", "/news/"]])]} /><NewsView /></>; }

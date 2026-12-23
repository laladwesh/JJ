import path from "node:path";
import type { Metadata } from "next";
import HomeView from "@/views/HomeView";
import JsonLd from "@/components/JsonLd";
import { load, imageSize } from "@/lib/seo-data";
import { abs } from "@/lib/site";
import { pageMeta, pageTitle, fit, IITG, CSE, ADDRESS, cardImage } from "@/lib/seo";

const d = load();
const portrait = d.portraitFile
  ? { url: abs(`/files/${d.profile.profile.portraitLegacyPath}`), alt: "Portrait of John Jose", ...imageSize(path.join(process.cwd(), "assets", d.portraitFile.fileName)) }
  : { ...cardImage };

export const metadata: Metadata = pageMeta({
  title: pageTitle("Professor of Computer Science"),
  description: fit("John Jose is a Professor of Computer Science and Engineering at IIT Guwahati working on multicore computer architecture, network on chip, memory systems and secure SoC design.",
    ["Leads the MARS Lab."]),
  path: "/", image: portrait as typeof cardImage,
});

const scholar = (u: string) => { const id = new URL(u).searchParams.get("user"); return id ? `https://scholar.google.co.in/citations?user=${id}` : u; };

export default function Page() {
  const p = d.profile, byKind = (k: string) => p.externalProfiles.find((e) => e.kind === k)?.url;
  const person = {
    "@type": "Person", "@id": abs("/") + "#person", name: "John Jose", jobTitle: "Professor", url: abs("/"), image: portrait.url,
    worksFor: { "@type": "CollegeOrUniversity", ...IITG, address: ADDRESS },
    affiliation: [{ "@type": "Organization", ...CSE }, { "@type": "Organization", name: p.profile.labName, url: p.profile.labUrl }],
    alumniOf: p.education.map((e) => ({ "@type": "CollegeOrUniversity", name: e.institution, url: e.institutionUrl?.replace(/^http:/, "https:") })),
    hasCredential: p.education.map((e) => ({ "@type": "EducationalOccupationalCredential", credentialCategory: "degree", name: `${e.degree}, ${e.institution}, ${e.startYear}-${e.endYear}` })),
    knowsAbout: p.researchAreas.map((a) => a.title),
    sameAs: [byKind("DBLP"), byKind("GOOGLE_SCHOLAR") && scholar(byKind("GOOGLE_SCHOLAR")!), byKind("SCOPUS"), byKind("IRINS"), byKind("CV")],
    contactPoint: { "@type": "ContactPoint", contactType: "academic enquiries", url: abs("/") + "#contact" },
  };
  const site = { "@type": "WebSite", "@id": abs("/") + "#website", name: "John Jose", url: abs("/"), inLanguage: "en-IN", publisher: { "@id": abs("/") + "#person" } };
  return <><JsonLd graph={[person, site]} /><HomeView /></>;
}

"use client";
import Link from "next/link";
import { useApi } from "@/lib/useApi";
import { href } from "@/lib/api";
import { Async } from "@/components/Shell";

type Profile = { profile: { name: string; title: string; department: string; institute: string; address: string; office: string; phone: string; emailMasked: string; intro: string; labName: string; labUrl: string; portrait: string | null };
  researchAreas: { title: string }[]; externalProfiles: { label: string; url: string; kind?: string }[];
  education: { degree: string; institution: string; institutionUrl: string | null; location: string; yearsText: string }[];
  experience: { role: string; organisation: string; organisationUrl: string | null; periodText: string }[] };
type News = { id: string; rawDate: string; date: string | null; text: string; links: { text: string; url: string }[] }[];

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

export default function HomeView() {
  const prof = useApi<Profile>("/profile");
  // const news = useApi<News>("/news"); // used by the hidden "Latest news" block
  return (
    <>
    <div className="hero-id">
      <a className="hero-logo" href="https://www.iitg.ac.in/" {...ext} aria-label="Indian Institute of Technology Guwahati (opens in a new tab)"><img src={href("/files/iit_logo.jpg")} alt="IIT Guwahati logo" width={96} height={117} /></a>
      <h1 className="name-caps">John Jose</h1>
    </div>
    <Async r={prof}>{({ profile: p, researchAreas, externalProfiles, education, experience }) => {
      return (
        <>
          <div className="masthead has-portrait">
            <div>
              <p className="affil"><span>{p.title}</span><span>{p.department}</span><span>{p.institute}</span><span>{p.address}</span></p>
              <ul className="profiles" aria-label="Academic profiles">
                {externalProfiles.filter((l) => ["CV", "DBLP", "GOOGLE_SCHOLAR"].includes(l.kind ?? "")).map((l) => <li key={l.url}><a href={l.url} {...ext}>{l.label}</a></li>)}
              </ul>
            </div>
            <div className="identity">
              {p.portrait && <figure className="portrait"><img src={href(p.portrait)} alt="Portrait of John Jose" width={184} height={230} /></figure>}
            </div>
          </div>

          <section aria-labelledby="research">
            <h2 id="research">Research</h2>
            <div className="research-row">
              <div>
                <ul className="areas">{researchAreas.map((a) => <li key={a.title}>{a.title}</li>)}</ul>
                <p className="more"><Link href="/projects/">Projects</Link> &nbsp;·&nbsp; <Link href="/publications/">Publications</Link></p>
              </div>
              {/* Latest news is hidden for now. To bring it back, restore the block below and the `news` hook above.
              <aside className="latest" aria-labelledby="latest">
                <h3 id="latest">Latest news</h3>
                <Async r={news}>{(items) => (
                  <>
                    <ul className="latest-list">{items.slice(0, 5).map((n) => (
                      <li key={n.id}>
                        <time>{n.rawDate}</time>
                        <p><Link href="/news/">{n.text}</Link></p>
                        {n.links[0] && <a className="latest-ext" href={n.links[0].url} {...ext}>{n.links[0].text || "Open link"}</a>}
                      </li>
                    ))}</ul>
                    <p className="more"><Link href="/news/">All news</Link></p>
                  </>
                )}</Async>
              </aside>
              */}
            </div>
          </section>

          <section aria-labelledby="exp">
            <h2 id="exp">Career</h2>
            <dl className="timeline">{experience.map((e) => (
              <div key={e.role + e.periodText}><dt>{e.periodText}</dt>
                <dd><span className="role">{e.role}</span><br />{e.organisationUrl ? <a href={e.organisationUrl} {...ext}>{e.organisation}</a> : e.organisation}</dd></div>
            ))}</dl>
          </section>

          <section aria-labelledby="edu">
            <h2 id="edu">Education</h2>
            <dl className="timeline">{education.map((e) => (
              <div key={e.degree + e.yearsText}><dt>{e.yearsText}</dt>
                <dd><span className="role">{e.degree}</span><br />{e.institutionUrl ? <a href={e.institutionUrl} {...ext}>{e.institution}</a> : e.institution}{e.location && `, ${e.location}`}</dd></div>
            ))}</dl>
          </section>
        </>
      );
    }}</Async>
    </>
  );
}

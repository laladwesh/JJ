"use client";
import Link from "next/link";
import { useApi } from "@/lib/useApi";
import { href } from "@/lib/api";
import { Async } from "@/components/Shell";
import MeshDiagram from "@/components/MeshDiagram";

type Profile = { profile: { name: string; title: string; department: string; institute: string; address: string; office: string; phone: string; emailMasked: string; intro: string; labName: string; labUrl: string; portrait: string | null };
  researchAreas: { title: string }[]; externalProfiles: { label: string; url: string }[];
  education: { degree: string; institution: string; institutionUrl: string | null; location: string; yearsText: string }[];
  experience: { role: string; organisation: string; organisationUrl: string | null; periodText: string }[] };
type News = { id: string; rawDate: string; date: string | null; text: string; links: { text: string; url: string }[] }[];

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

export default function HomeView() {
  const prof = useApi<Profile>("/profile");
  const news = useApi<News>("/news");
  return (
    <>
    <p className="kicker">Professor</p>
    <h1>John Jose</h1>
    <Async r={prof}>{({ profile: p, researchAreas, externalProfiles, education, experience }) => {
      const summary = p.intro.split(/(?<=\.)\s+/).slice(0, 2).join(" ");
      return (
        <>
          <div className={`masthead ${p.portrait ? "has-portrait" : ""}`}>
            <div>
              <p className="affil"><span>{p.title}, {p.department}</span><span>{p.institute}</span><span>{p.address}</span></p>
              <div className="contact" id="contact"><dl>
                <dt>Office</dt><dd>{p.office}</dd>
                <dt>Telephone</dt><dd>{p.phone}</dd>
                <dt>Email</dt><dd>{p.emailMasked}</dd>
              </dl></div>
              <ul className="profiles" aria-label="Academic profiles">
                {externalProfiles.map((l) => <li key={l.url}><a href={l.url} {...ext}>{l.label}</a></li>)}
              </ul>
            </div>
            {p.portrait && <figure className="portrait"><img src={href(p.portrait)} alt="Portrait of John Jose" width={184} height={230} /></figure>}
          </div>

          <section aria-labelledby="research">
            <h2 id="research">Research</h2>
            <div className="research-row">
              <div>
                <p className="prose">{summary} The group, the <a href={p.labUrl} {...ext}>{p.labName}</a>, works on:</p>
                <ol className="areas">{researchAreas.map((a) => <li key={a.title}><span>{a.title}</span></li>)}</ol>
              </div>
              <MeshDiagram />
            </div>
            <p className="more"><Link href="/research/">Projects and publications</Link></p>
          </section>

          <section aria-labelledby="latest">
            <h2 id="latest">Latest news</h2>
            <Async r={news}>{(items) => (
              <>
                <ol className="entries">{items.slice(0, 5).map((n) => (
                  <li key={n.id}><time>{n.rawDate}</time><p>{n.text}</p></li>
                ))}</ol>
                <p className="more"><Link href="/news/">All news</Link></p>
              </>
            )}</Async>
          </section>

          <div className="two-col">
            <section aria-labelledby="edu">
              <h2 id="edu">Education</h2>
              <dl className="timeline">{education.map((e) => (
                <div key={e.degree + e.yearsText}><dt>{e.yearsText}</dt>
                  <dd><span className="role">{e.degree}</span><br />{e.institutionUrl ? <a href={e.institutionUrl} {...ext}>{e.institution}</a> : e.institution}{e.location && `, ${e.location}`}</dd></div>
              ))}</dl>
            </section>
            <section aria-labelledby="exp">
              <h2 id="exp">Career</h2>
              <dl className="timeline">{experience.map((e) => (
                <div key={e.role + e.periodText}><dt>{e.periodText}</dt>
                  <dd><span className="role">{e.role}</span><br />{e.organisationUrl ? <a href={e.organisationUrl} {...ext}>{e.organisation}</a> : e.organisation}</dd></div>
              ))}</dl>
            </section>
          </div>
        </>
      );
    }}</Async>
    </>
  );
}

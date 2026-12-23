"use client";
import { useApi } from "@/lib/useApi";
import { href } from "@/lib/api";
import { Async } from "@/components/Shell";

type M = { id: string; category: string; role: string; honorific: string | null; name: string; profileUrl: string | null; photo: string | null; designation: string; joinedText: string | null; periodText: string | null; endYear: number | null; researchTopic: string | null; thesisTitle: string | null; thesisDateText: string | null; coSupervisors: { name: string; url: string | null }[]; background: string | null; currentAffiliation: string | null; firstJob: string | null; honours: string[] };
const GROUPS = [["PDF_ALUMNI", "Post-doctoral alumni"], ["PHD_ALUMNI", "Ph.D. alumni"], ["MTECH_ALUMNI", "M.Tech. alumni"], ["BTECH_ALUMNI", "B.Tech. alumni"]] as const;
const ext = { target: "_blank", rel: "noopener noreferrer" } as const;
const nm = (m: M) => `${m.honorific ?? ""} ${m.name}`.trim();

export default function StudentsView() {
  const r = useApi<M[]>("/team");
  return (
    <>
      <h1 className="page-title">Students and team</h1>
      <p className="lede">Members of the MARS Lab, and alumni who worked with Prof. Jose. <a href="#alumni">Skip to alumni</a></p>
      <Async r={r}>{(all) => (
        <>
          <section aria-labelledby="current">
            <h2 id="current">Current team</h2>
            <ul className="people">{all.filter((m) => m.category === "CURRENT").map((m) => (
              <li key={m.id}>
                {m.photo ? <img src={href(m.photo)} alt={`Photograph of ${nm(m)}`} width={72} height={90} loading="lazy" /> : <span aria-hidden />}
                <div>
                  <h3>{m.profileUrl ? <a href={m.profileUrl} {...ext}>{nm(m)}</a> : nm(m)}</h3>
                  <p>{m.designation}{m.joinedText && ` · joined ${m.joinedText}`}</p>
                  {m.researchTopic && <p>Topic: {m.researchTopic}</p>}
                  {m.coSupervisors.length > 0 && <p className="muted">Co-supervised with {m.coSupervisors.map((c, i) => <span key={i}>{i > 0 && ", "}{c.url ? <a href={c.url} {...ext}>{c.name}</a> : c.name}</span>)}</p>}
                  {m.honours.map((h, i) => <p key={i} className="honour">{h}</p>)}
                  {m.background && <p className="muted">{m.background}</p>}
                </div>
              </li>
            ))}</ul>
          </section>
          <section id="alumni" aria-labelledby="alumni-h"><h2 id="alumni-h">Alumni</h2>
            {GROUPS.map(([cat, title]) => {
              const list = all.filter((m) => m.category === cat).sort((a, b) => (b.endYear ?? 0) - (a.endYear ?? 0));
              if (!list.length) return null;
              return (
                <div className="table-wrap" key={cat} role="region" aria-label={title} tabIndex={0}>
                  <table>
                    <caption>{title} <span className="muted small">({list.length})</span></caption>
                    <thead><tr><th scope="col">Name</th><th scope="col">Period</th><th scope="col">{cat === "BTECH_ALUMNI" ? "Project" : "Thesis or topic"}</th><th scope="col">Afterwards</th></tr></thead>
                    <tbody>{list.map((m) => (
                      <tr key={m.id}>
                        <td className="who">{m.photo && <img src={href(m.photo)} alt={`Photograph of ${nm(m)}`} width={40} height={50} loading="lazy" />}<span>{m.profileUrl ? <a href={m.profileUrl} {...ext}>{nm(m)}</a> : nm(m)}</span>{m.honours.map((h, i) => <span key={i} className="sub">{h}</span>)}</td>
                        <td>{m.periodText ?? ""}</td>
                        <td>{m.thesisTitle ?? m.researchTopic ?? ""}{m.coSupervisors.length > 0 && <span className="sub">With {m.coSupervisors.map((c) => c.name).join(", ")}</span>}</td>
                        <td>{m.currentAffiliation ?? ""}{m.firstJob && <span className="sub">First job: {m.firstJob}</span>}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              );
            })}
          </section>
        </>
      )}</Async>
    </>
  );
}

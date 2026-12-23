"use client";
import { useMemo, useState } from "react";
import { useApi } from "@/lib/useApi";
import { href } from "@/lib/api";
import { Async } from "@/components/Shell";

type Pub = { id: string; code: string; type: string; year: number; title: string; authors: string; venue: string; doi: string | null; doiUrl: string | null; pdf: string | null; pdfUnavailable: boolean };
type Proj = { code: string; title: string; url: string | null; subtitle: string | null; agency: string; durationText: string; fundingText: string; status: string; statusNote: string | null; people: { role: string; text: string }[] };
type Data = { projects: Proj[]; publications: Pub[]; profiles: { label: string; url: string }[] };
const TYPES: Record<string, string> = { JOURNAL: "Journal articles", CONFERENCE: "Conference papers", BOOK_CHAPTER: "Book chapters" };
const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

export default function ResearchView() {
  const r = useApi<Data>("/research");
  const [type, setType] = useState(""), [year, setYear] = useState("");
  const years = useMemo(() => [...new Set((r.data?.publications ?? []).map((p) => p.year))].sort((a, b) => b - a), [r.data]);
  const pubs = (r.data?.publications ?? []).filter((p) => (!type || p.type === type) && (!year || String(p.year) === year));
  return (
    <>
      <h1 className="page-title">Research</h1>
      <p className="lede">Funded projects and publications. Complete, indexed lists are on the profiles below.</p>
      <Async r={r}>{(d) => (
        <>
          <section aria-labelledby="projects">
            <h2 id="projects">Funded projects</h2>
            <div className="table-wrap" role="region" aria-label="Funded projects" tabIndex={0}>
              <table>
                <thead><tr><th scope="col">No.</th><th scope="col">Project</th><th scope="col">Agency and period</th><th scope="col">Status</th></tr></thead>
                <tbody>{d.projects.map((p) => (
                  <tr key={p.code}>
                    <td>{p.code}</td>
                    <td>{p.url ? <a href={p.url} {...ext}>{p.title}</a> : p.title}{p.subtitle && <span className="sub">{p.subtitle}</span>}
                      {p.people.map((x, i) => <span className="sub" key={i}>{x.role}: {x.text.replace(/ && /g, "; ")}</span>)}</td>
                    <td>{p.agency}<span className="sub">{p.durationText}{p.fundingText && ` · ${p.fundingText}`}</span></td>
                    <td>{p.status === "ONGOING" ? "Ongoing" : "Completed"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="pubs">
            <h2 id="pubs">Publications</h2>
            <p className="small">{d.profiles.map((l, i) => <span key={l.url}>{i > 0 && " · "}<a href={l.url} {...ext}>{l.label}</a></span>)}</p>
            <form className="filters" onSubmit={(e) => e.preventDefault()} aria-label="Filter publications">
              <label>Type<select value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Year<select value={year} onChange={(e) => setYear(e.target.value)}><option value="">All years</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></label>
              {(type || year) && <button type="button" className="btn" onClick={() => { setType(""); setYear(""); }}>Clear</button>}
            </form>
            <p className="count" aria-live="polite">{pubs.length} {pubs.length === 1 ? "publication" : "publications"}</p>
            {Object.keys(TYPES).filter((t) => pubs.some((p) => p.type === t)).map((t) => {
              const list = pubs.filter((p) => p.type === t);
              const ys = [...new Set(list.map((p) => p.year))];
              return (
                <div key={t}>
                  <h3>{TYPES[t]}</h3>
                  {ys.map((y) => (
                    <div key={y}>
                      <h4 className="year">{y}</h4>
                      <ol className="pubs">{list.filter((p) => p.year === y).map((p) => (
                        <li key={p.id}>
                          <span className="code">{p.code}</span>
                          <div>
                            <div className="title">{p.title}</div>
                            <p className="meta">{p.authors}</p>
                            <p className="meta">{p.venue}</p>
                            <p className="acts">
                              {p.doiUrl && <a href={p.doiUrl} {...ext} aria-label={`${p.doi ? `DOI ${p.doi}` : "Publisher page"}: ${p.title}`}>{p.doi ? `DOI ${p.doi}` : "Publisher page"}</a>}
                              {p.pdf ? <a href={href(p.pdf)} aria-label={`PDF: ${p.title}`}>PDF</a> : p.pdfUnavailable ? <span className="muted">PDF unavailable</span> : null}
                            </p>
                          </div>
                        </li>
                      ))}</ol>
                    </div>
                  ))}
                </div>
              );
            })}
          </section>
        </>
      )}</Async>
    </>
  );
}

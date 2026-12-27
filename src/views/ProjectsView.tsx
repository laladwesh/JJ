"use client";
import { useApi } from "@/lib/useApi";
import { href } from "@/lib/api";
import { Async } from "@/components/Shell";
type Pub = { id: string; code: string; type: string; year: number; title: string; authors: string; venue: string; doi: string | null; doiUrl: string | null; pdf: string | null; pdfUnavailable: boolean };
type Proj = { code: string; title: string; url: string | null; subtitle: string | null; agency: string; durationText: string; fundingText: string; status: string; statusNote: string | null; people: { role: string; text: string }[] };
type Data = { projects: Proj[]; publications: Pub[]; profiles: { label: string; url: string }[] };
const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

export default function ProjectsView() {
  const r = useApi<Data>("/research");
  return (
    <>
      <h1 className="page-title">Projects</h1>
      <p className="lede">Funded research projects led by John Jose.</p>
      <Async r={r}>{(d) => (
        <>
          <section aria-labelledby="projects">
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
        </>
      )}</Async>
    </>
  );
}

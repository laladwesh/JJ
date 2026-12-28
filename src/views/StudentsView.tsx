"use client";
import { useMemo, useState } from "react";
import { useApi } from "@/lib/useApi";
import { href } from "@/lib/api";
import { Async } from "@/components/Shell";

type M = { id: string; category: string; role: string; honorific: string | null; name: string; profileUrl: string | null; photo: string | null; designation: string; joinedText: string | null; periodText: string | null; endYear: number | null; researchTopic: string | null; thesisTitle: string | null; thesisDateText: string | null; coSupervisors: { name: string; url: string | null }[]; background: string | null; currentAffiliation: string | null; firstJob: string | null; honours: string[] };
const GROUPS = [["PDF_ALUMNI", "Post-doctoral alumni"], ["PHD_ALUMNI", "Ph.D. alumni"], ["MTECH_ALUMNI", "M.Tech. alumni"], ["BTECH_ALUMNI", "B.Tech. alumni"]] as const;
const PROGRAMMES: Record<string, string> = { POSTDOC: "Post-doctoral", PHD: "Ph.D.", MTECH: "M.Tech.", BTECH: "B.Tech." };
/** First and last year a member was with the group (the period text can run a year past endYear). */
function span(m: M & { startYear?: number | null }): [number, number] {
  const ys = (m.periodText ?? "").match(/\b(?:19|20)\d{2}\b/g)?.map(Number) ?? [];
  const start = m.startYear ?? (ys.length ? Math.min(...ys) : m.endYear ?? 0);
  const end = Math.max(m.endYear ?? 0, ...(ys.length ? ys : [0]), m.category === "CURRENT" ? new Date().getFullYear() : 0);
  return [start, end || start];
}
const ext = { target: "_blank", rel: "noopener noreferrer" } as const;
const nm = (m: M) => `${m.honorific ?? ""} ${m.name}`.trim();

export default function StudentsView() {
  const r = useApi<M[]>("/team");
  const [prog, setProg] = useState(""), [year, setYear] = useState("");
  const years = useMemo(() => {
    const all = (r.data ?? []).map(span); if (!all.length) return [] as number[];
    const lo = Math.min(...all.map((x) => x[0])), hi = Math.max(...all.map((x) => x[1]));
    return Array.from({ length: hi - lo + 1 }, (_, i) => hi - i);
  }, [r.data]);
  const keep = (m: M) => (!prog || m.role === prog) && (!year || (() => { const [a, b] = span(m); return Number(year) >= a && Number(year) <= b; })());
  return (
    <>
      <h1 className="page-title">Students Team</h1>
      <p className="lede">Members of the MARS Lab, and alumni who worked with Prof. Jose.</p>
      <Async r={r}>{(everyone) => { const all = everyone.filter(keep); const nCur = all.filter((m) => m.category === "CURRENT").length; return (
        <>
          <form className="filters" onSubmit={(e) => e.preventDefault()} aria-label="Filter students">
            <label>Programme<select value={prog} onChange={(e) => setProg(e.target.value)}><option value="">All programmes</option>{Object.entries(PROGRAMMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label>Year<select value={year} onChange={(e) => setYear(e.target.value)}><option value="">All years</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></label>
            {(prog || year) && <button type="button" className="btn" onClick={() => { setProg(""); setYear(""); }}>Clear</button>}
          </form>
          <p className="count" aria-live="polite">{all.length} {all.length === 1 ? "member" : "members"}{(prog || year) && " match"}</p>
          <section aria-labelledby="current">
            <div className="sec-head"><h2 id="current">Current team</h2><a className="jump" href="#alumni">Go to alumni ↓</a></div>
            {nCur === 0 && <p className="muted">No current members match the filter.</p>}
            <ul className="people">{all.filter((m) => m.category === "CURRENT").map((m) => (
              <li key={m.id}>
                {m.photo && <img src={href(m.photo)} alt={`Photo of ${nm(m)}`} width={72} height={90} decoding="async" />}
                <div>
                  <h3>{m.profileUrl ? <a href={m.profileUrl} {...ext}>{nm(m)}</a> : nm(m)}</h3>
                  <p className="p-role">{m.designation}{m.joinedText && ` · joined ${m.joinedText}`}</p>
                  {m.researchTopic && <p className="p-topic">Topic: {m.researchTopic}</p>}
                  {m.coSupervisors.length > 0 && <p className="p-cosup">Co-supervised with {m.coSupervisors.map((c, i) => <span key={i}>{i > 0 && ", "}{c.url ? <a href={c.url} {...ext}>{c.name}</a> : c.name}</span>)}</p>}
                  {m.honours.map((h, i) => <p key={i} className="honour">{h}</p>)}
                  {m.background && <p className="p-bg">{m.background}</p>}
                </div>
              </li>
            ))}</ul>
          </section>
          <section id="alumni" aria-labelledby="alumni-h"><div className="sec-head"><h2 id="alumni-h">Alumni</h2><a className="jump" href="#current">Go to current team ↑</a></div>
            {GROUPS.map(([cat, title]) => {
              const list = all.filter((m) => m.category === cat); // the API already sends them in the order set in the admin (Reorder team)
              if (!list.length) return null;
              return (
                <div className="table-wrap" key={cat} role="region" aria-label={title} tabIndex={0}>
                  <table className="alumni">
                    <caption>{title} <span className="muted small">({list.length})</span></caption>
                    <thead><tr><th scope="col">Name</th><th scope="col">Period</th><th scope="col">{cat === "BTECH_ALUMNI" ? "Project" : "Thesis or topic"}</th><th scope="col">Afterwards</th></tr></thead>
                    <tbody>{list.map((m) => (
                      <tr key={m.id}>
                        <td className="who">{m.photo && <img src={href(m.photo)} alt={`Photo of ${nm(m)}`} width={72} height={90} loading="lazy" decoding="async" />}<span>{m.profileUrl ? <a href={m.profileUrl} {...ext}>{nm(m)}</a> : nm(m)}</span>{m.honours.map((h, i) => <span key={i} className="sub">{h}</span>)}</td>
                        <td>{m.periodText ?? ""}</td>
                        <td>{m.thesisTitle ?? m.researchTopic ?? ""}{m.coSupervisors.length > 0 && <span className="sub">With {m.coSupervisors.map((c) => c.name).join(", ")}</span>}</td>
                        <td>{m.currentAffiliation ?? ""}{m.firstJob && <span className="sub">First job: {m.firstJob}</span>}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              );
            })}
            {!all.some((m) => m.category !== "CURRENT") && <p className="muted">No alumni match the filter.</p>}
          </section>
        </>
      ); }}</Async>
    </>
  );
}

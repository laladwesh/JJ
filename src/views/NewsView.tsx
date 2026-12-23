"use client";
import { useMemo, useState } from "react";
import { useApi } from "@/lib/useApi";
import { href, isExternal } from "@/lib/api";
import { Async } from "@/components/Shell";

type Item = { id: string; rawDate: string; date: string | null; year: number | null; dateNote: string | null; text: string; links: { text: string; url: string }[]; category: string };
const CAT: Record<string, string> = { PUBLICATION: "Publications", AWARD: "Awards", STUDENTS: "Students", APPOINTMENT: "Appointments", EVENT: "Events", TALK: "Talks and visits", PROJECT: "Projects", COURSE: "Courses", OTHER: "Other" };

export default function NewsView() {
  const r = useApi<Item[]>("/news");
  const [cat, setCat] = useState(""), [year, setYear] = useState("");
  const years = useMemo(() => [...new Set((r.data ?? []).map((n) => n.year).filter((y): y is number => !!y))].sort((a, b) => b - a), [r.data]);
  const cats = useMemo(() => [...new Set((r.data ?? []).map((n) => n.category))], [r.data]);
  const shown = (r.data ?? []).filter((n) => (!cat || n.category === cat) && (!year || String(n.year) === year));
  return (
    <>
      <h1 className="page-title">News</h1>
      <p className="lede">Announcements, awards, talks and group news, newest first.</p>
      <Async r={r}>{() => (
        <>
          <form className="filters" onSubmit={(e) => e.preventDefault()} aria-label="Filter news">
            <label>Category<select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{cats.map((c) => <option key={c} value={c}>{CAT[c] ?? c}</option>)}</select></label>
            <label>Year<select value={year} onChange={(e) => setYear(e.target.value)}><option value="">All years</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></label>
            {(cat || year) && <button type="button" className="btn" onClick={() => { setCat(""); setYear(""); }}>Clear</button>}
          </form>
          <p className="count" aria-live="polite">{shown.length} {shown.length === 1 ? "item" : "items"}</p>
          <ol className="entries">{shown.map((n) => (
            <li key={n.id}>
              <span className="when">{n.date ? <time dateTime={n.date}>{n.date.split("-").reverse().join(".")}</time> : <>{n.rawDate}<span className="note">{n.dateNote ?? "Date as written on the old page"}</span></>}</span>
              <div>
                <p>{n.text}<span className="tag">{CAT[n.category] ?? n.category}</span></p>
                {n.links.length > 0 && <p className="links">{n.links.map((l, i) => <span key={i}>{i > 0 && " · "}<a href={href(l.url)} {...(isExternal(l.url) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{l.text}</a></span>)}</p>}
              </div>
            </li>
          ))}</ol>
        </>
      )}</Async>
    </>
  );
}

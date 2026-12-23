"use client";
import { useApi } from "@/lib/useApi";
import { Async } from "@/components/Shell";

type C = { year: number; term: string; semester: string; code: string; title: string; level: string; note: string };
const TERM: Record<string, string> = { SPRING: "Spring", AUTUMN: "Autumn", OTHER: "" };

export default function CoursesView() {
  const r = useApi<C[]>("/courses");
  return (
    <>
      <h1 className="page-title">Courses</h1>
      <p className="lede">Courses taught at IIT Guwahati, most recent year first.</p>
      <Async r={r}>{(rows) => {
        const years = [...new Set(rows.map((c) => c.year))].sort((a, b) => b - a);
        return <>{years.map((y) => (
          <section key={y} aria-labelledby={`y${y}`}>
            <h2 id={`y${y}`}>{y}</h2>
            <div className="table-wrap" role="region" aria-label={`Courses in ${y}`} tabIndex={0}>
              <table>
                <thead><tr><th scope="col">Term</th><th scope="col">Code</th><th scope="col">Course</th><th scope="col">Level</th></tr></thead>
                <tbody>{rows.filter((c) => c.year === y).map((c, i) => (
                  <tr key={c.code + i}><td>{TERM[c.term] || c.semester}<span className="sub">{c.semester}</span></td><td>{c.code}</td><td>{c.title}{c.note && <span className="sub">{c.note}</span>}</td><td>{c.level}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </section>
        ))}</>;
      }}</Async>
    </>
  );
}

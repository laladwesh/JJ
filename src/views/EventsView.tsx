"use client";
import Link from "next/link";
import { useApi } from "@/lib/useApi";
import { Async } from "@/components/Shell";

type E = { slug: string; title: string; kind: string; sponsor: string | null; year: number; dateText: string; mode: string | null };

export default function EventsView() {
  const r = useApi<E[]>("/events");
  return (
    <>
      <h1 className="page-title">Workshops and events</h1>
      <p className="lede">An archive of workshops, training programmes and meetings organised or coordinated by Prof. Jose.</p>
      <Async r={r}>{(rows) => {
        const years = [...new Set(rows.map((e) => e.year))].sort((a, b) => b - a);
        return <>{years.map((y) => (
          <section key={y} aria-labelledby={`y${y}`}>
            <h2 id={`y${y}`}>{y}</h2>
            <ol className="entries">{rows.filter((e) => e.year === y).map((e) => (
              <li key={e.slug}>
                <span className="when">{e.dateText}</span>
                <div><p><Link href={`/events/${e.slug}/`}>{e.title}</Link></p>
                  <p className="small muted">{[e.kind, e.sponsor].filter(Boolean).join(" · ")}</p></div>
              </li>
            ))}</ol>
          </section>
        ))}</>;
      }}</Async>
    </>
  );
}

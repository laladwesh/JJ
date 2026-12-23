"use client";
import Link from "next/link";
import { useApi } from "@/lib/useApi";
import { href } from "@/lib/api";
import { Async } from "@/components/Shell";
import { Markdown } from "@/lib/markdown";

type Ev = { slug: string; title: string; kind: string; sponsor: string | null; year: number; dateText: string; mode: string | null; links: { label: string; url: string }[]; sections: { heading: string; body: string }[] };

export default function EventView({ slug, initialTitle }: { slug: string; initialTitle?: string }) {
  const r = useApi<Ev>(`/events/${encodeURIComponent(slug)}`);
  return (
    <Async r={r} title={initialTitle}>{(e) => (
      <article>
        <p className="crumb"><Link href="/events/">All events</Link></p>
        <h1 className="page-title">{e.title}</h1>
        <p className="lede">{[e.dateText, e.sponsor, e.mode?.replace("_", " ").toLowerCase()].filter(Boolean).join(" · ")}</p>
        <p className="notice">This is an archive page for a past event. Registration, deadlines and contact details may no longer be valid.</p>
        {e.links.length > 0 && <p className="small">{e.links.map((l, i) => <span key={i}>{i > 0 && " · "}<a href={href(l.url)}>{l.label}</a></span>)}</p>}
        {e.sections.map((s, i) => <section key={i} aria-labelledby={`s${i}`}><h2 id={`s${i}`}>{s.heading}</h2><Markdown source={s.body} /></section>)}
      </article>
    )}</Async>
  );
}

"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { Remote } from "@/lib/useApi";

const NAV = [["/", "Home"], ["/publications/", "Publications"], ["/projects/", "Projects"], ["/students/", "Students"], ["/courses/", "Courses"], ["/news/", "News"], ["/events/", "Events"]] as const;

export function Nav() {
  const pathname = usePathname() ?? "/";
  const path = pathname.replace(/\/?$/, "/");
  const [open, setOpen] = useState(false);
  const [touched, setTouched] = useState(false); // animate only after the first tap, never on page load
  const [js, setJs] = useState(false); // without JavaScript the menu simply stays open as a normal list
  useEffect(() => setJs(true), []);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [open]);
  return (
    <>
      <button type="button" className="nav-toggle" hidden={!js} aria-expanded={open} aria-controls="site-menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => { setTouched(true); setOpen((o) => !o); }}>
        <span className="bars" aria-hidden="true" />
        <span className="nav-label" aria-hidden="true">{open ? "Close" : "Menu"}</span>
      </button>
      {js && open && <div className="nav-scrim" aria-hidden="true" onClick={() => setOpen(false)} />}
      <nav id="site-menu" className={`site-nav${js ? " js" : ""}${open ? " open" : ""}${touched ? " anim" : ""}`} aria-label="Main">
        <ul onClick={() => setOpen(false)}>
          {NAV.map(([to, label]) => {
            const here = to === "/" ? path === "/" : path.startsWith(to);
            return <li key={to}><Link href={to} aria-current={here ? "page" : undefined}>{label}</Link></li>;
          })}
          <li><a href="https://tinyurl.com/y9qs9jl6" target="_blank" rel="noopener noreferrer">MARS Lab<span className="sr-only"> (opens in a new tab)</span></a></li>
        </ul>
      </nav>
    </>
  );
}

/** Loading / error wrapper for a fetched resource. */
export function Async<T>({ r, children, title }: { r: Remote<T>; children: (d: T) => ReactNode; title?: string }) {
  if (r.data) return <>{children(r.data)}</>;
  const h1 = title ? <h1 className="page-title">{title}</h1> : null;
  if (r.error) return <>{h1}<div className="status-msg error" role="alert"><p>The content could not be loaded just now.</p><button className="btn" onClick={r.retry}>Try again</button></div></>;
  return <>{h1}<p className="status-msg" role="status">Loading…</p></>;
}

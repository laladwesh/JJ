"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { Remote } from "@/lib/useApi";

const NAV = [["/", "Home"], ["/publications/", "Publications"], ["/projects/", "Projects"], ["/students/", "Students"], ["/courses/", "Courses"], ["/news/", "News"], ["/events/", "Events"]] as const;

export function Nav() {
  const path = (usePathname() ?? "/").replace(/\/?$/, "/");
  return (
    <nav className="site-nav" aria-label="Main">
      <ul>
        {NAV.map(([to, label]) => {
          const here = to === "/" ? path === "/" : path.startsWith(to);
          return <li key={to}><Link href={to} aria-current={here ? "page" : undefined}>{label}</Link></li>;
        })}
      </ul>
    </nav>
  );
}

/** Loading / error wrapper for a fetched resource. */
export function Async<T>({ r, children, title }: { r: Remote<T>; children: (d: T) => ReactNode; title?: string }) {
  if (r.data) return <>{children(r.data)}</>;
  const h1 = title ? <h1 className="page-title">{title}</h1> : null;
  if (r.error) return <>{h1}<div className="status-msg error" role="alert"><p>The content could not be loaded just now.</p><button className="btn" onClick={r.retry}>Try again</button></div></>;
  return <>{h1}<p className="status-msg" role="status">Loading…</p></>;
}

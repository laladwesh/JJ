"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { Remote } from "@/lib/useApi";

const NAV = [["/", "Home"], ["/news/", "News"], ["/research/", "Research"], ["/courses/", "Courses"], ["/events/", "Events"], ["/students/", "Students"]] as const;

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
export function Async<T>({ r, children }: { r: Remote<T>; children: (d: T) => ReactNode }) {
  if (r.data) return <>{children(r.data)}</>;
  if (r.error) return <div className="status-msg error" role="alert"><p>The content could not be loaded just now.</p><button className="btn" onClick={r.retry}>Try again</button></div>;
  return <p className="status-msg" role="status">Loading…</p>;
}

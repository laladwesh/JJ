import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: { absolute: "Page Not Found | John Jose, IIT Guwahati" }, robots: { index: false, follow: false } };
export default function NotFound() {
  return <><h1>Page not found</h1><p className="lede">That page is not on this site. <Link href="/">Return to the home page</Link>.</p></>;
}

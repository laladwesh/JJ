import Link from "next/link";
export const metadata = { title: "Page not found" };
export default function NotFound() {
  return <><h1>Page not found</h1><p className="lede">That page is not on this site. <Link href="/">Return to the home page</Link>.</p></>;
}

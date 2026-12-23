import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Newsreader, Source_Sans_3 } from "next/font/google";
import { Nav } from "@/components/Shell";
import { BASE_PATH, INDEXABLE, SITE_ORIGIN } from "@/lib/site";
import "./globals.css";

const serif = Newsreader({ subsets: ["latin"], variable: "--font-serif", display: "swap", style: ["normal", "italic"] });
const sans = Source_Sans_3({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  applicationName: "John Jose",
  title: { default: "John Jose | IIT Guwahati", template: "%s | John Jose" },
  description: "Professor John Jose, Department of Computer Science and Engineering, IIT Guwahati. Multicore architecture, publications, courses and the MARS Lab.",
  authors: [{ name: "John Jose" }],
  robots: { index: INDEXABLE, follow: INDEXABLE }, // pages override per route; staging stays noindex
  formatDetection: { telephone: false, email: false, address: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#FFFFFF", colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="site-header">
          <div className="wrap">
            <Link className="brand" href="/">John Jose<small>Department of Computer Science &amp; Engineering, IIT Guwahati</small></Link>
            <Nav />
          </div>
        </header>
        <main id="main" tabIndex={-1}><div className="wrap">
          <noscript><p className="notice">This site loads its content with JavaScript. Please enable it to read the pages.</p></noscript>
          {children}
        </div></main>
        <footer className="site-footer"><div className="wrap">
          <p>Indian Institute of Technology Guwahati, Guwahati 781039, Assam, India.</p>
          <p><a href={`${BASE_PATH}/sitemap.xml`}>Sitemap</a></p>
          <p>Archived pages describe past events; dates, deadlines and contact details on them may no longer apply.</p>
        </div></footer>
      </body>
    </html>
  );
}

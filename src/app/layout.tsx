import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Newsreader, Source_Sans_3 } from "next/font/google";
import { Nav } from "@/components/Shell";
import { BASE_PATH, INDEXABLE, SITE_ORIGIN } from "@/lib/site";
import { load } from "@/lib/seo-data";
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

const profiles = load().profile.externalProfiles.filter((e) => ["DBLP", "GOOGLE_SCHOLAR", "SCOPUS", "IRINS", "LAB"].includes(e.kind));

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="site-header">
          <div className="wrap">
            <a className="logo" href="https://www.iitg.ac.in/" target="_blank" rel="noopener noreferrer" aria-label="Indian Institute of Technology Guwahati (opens in a new tab)"><img src={`${BASE_PATH}/files/iit_logo.jpg`} alt="IIT Guwahati logo" width={40} height={39} /></a>
            <Link className="brand" href="/">John Jose<small>Department of Computer Science &amp; Engineering, IIT Guwahati</small></Link>
            <Nav />
          </div>
        </header>
        <main id="main" tabIndex={-1}><div className="wrap">
          <noscript><p className="notice">This site loads its content with JavaScript. Please enable it to read the pages.</p></noscript>
          {children}
        </div></main>
        <footer className="site-footer">
          <div className="wrap">
            <div className="foot-grid">
              <div>
                <p className="foot-name">John Jose</p>
                <p>Professor, Department of Computer Science &amp; Engineering<br />Indian Institute of Technology Guwahati<br />Guwahati 781039, Assam, India</p>
              </div>
              <nav aria-label="Site">
                <p className="foot-head">On this site</p>
                <ul>
                  <li><Link href="/publications/">Publications</Link></li><li><Link href="/projects/">Projects</Link></li><li><Link href="/students/">Students</Link></li>
                  <li><Link href="/courses/">Courses</Link></li><li><Link href="/news/">News</Link></li><li><Link href="/events/">Events</Link></li><li><a href={`${BASE_PATH}/sitemap.xml`}>Sitemap</a></li>
                </ul>
              </nav>
              <nav aria-label="Academic profiles">
                <p className="foot-head">Profiles</p>
                <ul>{profiles.map((e) => <li key={e.url}><a href={e.url} target="_blank" rel="noopener noreferrer">{e.label}</a></li>)}</ul>
              </nav>
            </div>
            <p className="foot-note">Archived pages describe past events; dates, deadlines and contact details on them may no longer apply.</p>
            <p className="credit">Designed, built and deployed by <a href="https://avinashgupta.in" target="_blank" rel="noopener noreferrer">Avinash Gupta</a> (B.Tech, 2023–27) · <a href="https://avinashgupta.in" target="_blank" rel="noopener noreferrer">avinashgupta.in</a><br />Dedicated to Prof. John Jose, with gratitude.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}

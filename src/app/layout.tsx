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
            <Link className="brand" href="/">John Jose, IIT Guwahati</Link>
            <Nav />
          </div>
        </header>
        <main id="main" tabIndex={-1}><div className="wrap">
          <noscript><p className="notice">This site loads its content with JavaScript. Please enable it to read the pages.</p></noscript>
          {children}
        </div></main>
        <footer className="site-footer" id="contact">
          <div className="wrap">
            <div className="foot-grid">
              <div className="foot-id">
                <a className="foot-logo" href="https://www.iitg.ac.in/" target="_blank" rel="noopener noreferrer" aria-label="Indian Institute of Technology Guwahati (opens in a new tab)"><img src={`${BASE_PATH}/files/iit_logo.jpg`} alt="IIT Guwahati logo" width={112} height={136} /></a>
                <div>
                  <p className="foot-name">John Jose</p>
                  <p>Professor<br />Department of Computer Science &amp; Engineering<br />Indian Institute of Technology Guwahati<br />Guwahati 781039, Assam, India</p>
                </div>
              </div>
              <div>
                <p className="foot-head">Contact</p>
                <dl className="foot-contact"><dt>Office</dt><dd>Room Number H-201, CSE Dept, IITG</dd><dt>Telephone</dt><dd>0361-2583256</dd></dl>
              </div>
              <nav aria-label="Academic profiles">
                <p className="foot-head">Profiles</p>
                <ul className="inline">{profiles.map((e) => <li key={e.url}><a href={e.url} target="_blank" rel="noopener noreferrer">{e.label}</a></li>)}</ul>
              </nav>
            </div>
            <p className="foot-note">Archived pages describe past events; dates, deadlines and contact details on them may no longer apply. <a href={`${BASE_PATH}/sitemap.xml`}>Sitemap</a></p>
            <div className="credit">
              <p className="byline">Designed, developed and deployed by <a href="https://avinashgupta.in" target="_blank" rel="noopener noreferrer">Avinash Gupta</a> <span aria-hidden="true">&middot;</span> <a href="https://avinashgupta.in" target="_blank" rel="noopener noreferrer">avinashgupta.in</a></p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}

# Prof. John Jose — portfolio site

A static public site plus an API and admin panel, built to be maintained for about ten years.

```
frontend (repo root)   Next.js static export -> out/    uploaded by SFTP to the IIT Guwahati web folder
backend/               Express + Mongoose + AdminJS      runs on Render, data in MongoDB Atlas M0
data/                  JSON written by the scrape parsers (seed input) and the old-URL redirect map
```

The site has **no server at runtime**. Each page loads its content in the browser from the API (`NEXT_PUBLIC_API_URL`).
Editing content in `/admin` changes the site immediately for new visitors (the API caches for 5 minutes); no rebuild is needed.
You rebuild and re-upload only for code changes, **new event pages**, or changed public files (below).

## Run it locally

Requirements: Node 20+.

```bash
# 1. backend (needs a MongoDB; see the no-Atlas option below)
cd backend && npm install
cp .env.example .env            # then fill in the values — never commit this file
npm run seed                    # idempotent; run it twice if you like, the second run creates nothing
npm run dev                     # API on :4000, admin at http://localhost:4000/admin

# 2. frontend
cd .. && npm install
cp .env.example .env.local      # NEXT_PUBLIC_API_URL=http://localhost:4000
npm run assets:sync             # copies the public PDFs/images into public/files
npm run dev                     # http://localhost:3000   (the backend's FRONTEND_ORIGIN must include it)
```

No Atlas yet? `cd backend && npm run test:local -- --keep` starts a throw-away in-memory MongoDB, seeds it, runs the checks and leaves
the API and admin on :4000 (login `owner@localhost.test` / `Local-Test-Only-1`; data is lost when you stop it).

### Build and check the static site

```bash
npm run build      # -> out/ (fully static; also writes redirect pages, .htaccess and redirects.json into out/)
npm run serve      # serves out/ at http://localhost:3000 (honours NEXT_PUBLIC_BASE_PATH)
```

If the API is reachable while building, event pages for **new** events are generated too (`generateStaticParams` asks `/api/events`);
otherwise only the events in `data/events.json` get a page.

## Environment variables

**Backend** (`backend/.env` locally; Render dashboard in production). Values are never written anywhere in the repository.

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | Atlas M0 connection string |
| `FRONTEND_ORIGIN` | The only origin(s) allowed to call the API from a browser, `https://www.iitg.ac.in` in production (comma-separate several; add `http://localhost:3000` only for local work) |
| `JWT_SECRET` | Signs API login tokens (long random string) |
| `SESSION_SECRET` | Signs the admin-panel session (long random string) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First OWNER, created by the seed only if no owner exists |
| `NODE_ENV` | `production` on Render |
| `PORT` | Set by Render |
| `KEEPALIVE_URL` | Optional, this service's public URL (self-ping, see Maintenance) |

**Frontend** (`.env.local` at build time; public values only): `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_BASE_PATH` (`/johnjose` if the site lives in that folder, empty at a domain root).

## Deploy

**Backend on Render** — New Web Service from this repository, root directory = repository root.
Build command `npm --prefix backend install`, start command `node backend/server.js`, health check path `/api/health`.
Set `MONGODB_URI`, `FRONTEND_ORIGIN`, `JWT_SECRET`, `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `NODE_ENV=production`.
In Atlas, allow Render's outbound IPs (or `0.0.0.0/0` on M0, protected by the database user's password).
Seed once from your machine with the production URI in `backend/.env`: `npm --prefix backend run seed`. Then change the owner password in `/admin` (Users).

**Frontend by SFTP** — set `NEXT_PUBLIC_API_URL` to the Render URL, `NEXT_PUBLIC_BASE_PATH` as needed, run `npm run assets:sync && npm run build`,
and upload the **contents of `out/`** (including the hidden `.htaccess`) to the web folder.

## How the owner edits content

Open `https://<render-url>/admin`. Roles: **OWNER** does everything; **EDITOR** edits content only (not Users, the Audit log, or file visibility).
Every create, update, delete and login is recorded in the **AuditLog** (OWNER can read it under *System*). Hide something without deleting by unticking *published*.

* **News / publications / projects / courses / team / events** — edit the records directly. News keeps the *raw date* exactly as written beside the parsed date.
* **New PDF or image** — put the file in `assets/`, then in the admin add an *Asset* (OWNER): Title, Kind, Group, Link (`/files/<folder>/<name>` for a file on this site, or a full https:// URL), and tick *Public*. Use the *Copy* button in the Assets list to copy the full link. Then `npm run assets:sync && npm run build` and re-upload `out/`. Editors can fix an asset's title, kind, group and note; only the OWNER can change *Public* or *Link*.
* **Files held back** — an asset with *Public* unticked is never sent by the API and never copied into `out/files`. Making one public is a decision for the OWNER; see `reports/held-back-confirm.md`.

### Asset model migration (one time)

If the database was seeded with the previous Asset layout, run once from `backend/`, **before** starting the new backend: `npm run migrate:assets` (dry run: counts only), then `npm run migrate:assets -- --write`. It is re-runnable. Set `PUBLIC_SITE_URL` so the Copy button copies full URLs.

## Old URLs

`data/redirects.json` (185 entries, served at `/api/redirects` and copied to `out/redirects.json`) maps old `/johnjose/...` URLs to the new routes and `/files/...`.
`npm run build` turns it into `out/.htaccess` (301 rules, if the college server honours `.htaccess`) and small redirect pages for the old `.html` URLs.
Old PDF/image URLs redirect to `/files/...`; that works only if the new site is served from the same `/johnjose/` folder.

## SEO

Search metadata is generated at build time from `data/*.json` (so it reflects the seeded content; rebuild after big content changes):
unique title and description per page, canonical, Open Graph and Twitter tags, JSON-LD, `sitemap.xml`, `robots.txt` and `manifest.webmanifest`.
Three build variables control it (see `.env.example`): `NEXT_PUBLIC_SITE_URL` (all absolute URLs; the base path is not added twice if it is already in the value),
`NEXT_PUBLIC_BASE_PATH`, and `NEXT_PUBLIC_ROBOTS` — **`noindex` (default) keeps search engines out; set `index` for production**.
`npm run build && node scripts/seo-check.mjs out <site root>` verifies titles, descriptions, canonicals, JSON-LD and that no contact detail or held-back file name leaks into metadata.
`robots.txt` is only honoured at a host's root, so on `www.iitg.ac.in/johnjose/` the per-page `robots` meta tag is what applies.

## Privacy

* E-mail is stored plain, but the API only ever sends `name [at] host [dot] tld`; phone numbers inside event text are replaced by "[number withheld]".
* API responses contain only `PUBLIC` + present files. Held-back and missing files have no path at all.
* Student and alumni photos are shown with the owner's consent (see `reports/consent.md`), and only when the photo file itself is `PUBLIC`. Held-back photos never leave the server.

## Scrape pipeline (kept for provenance)

`crawl.mjs` → `raw/`, `assets/`; `npm run inventory` → `inventory.json`; `npm run parse` → `data/*.json` and `reports/*.md`; findings in `AUDIT.md`.

## Maintenance notes for the next ten years

* **Dependencies:** Next.js, React, AdminJS and Mongoose each get a major release every year or two. Pin, then upgrade one at a time. `npm run build` and `npm --prefix backend run test:local` are the safety net.
* **The static site outlives the backend.** If Render or Atlas disappear, only the dynamic content stops loading. Keep a copy of `data/` and a periodic Atlas export (`mongodump`); the seed can rebuild everything from `data/`.
* **Render free tier sleeps** after about 15 minutes idle, so the first visit after a quiet spell is slow. Point an external monitor (e.g. UptimeRobot) at `/api/health` every 10 minutes, or move to a paid instance.
* **Atlas M0** has a 512 MB limit; this data uses well under 5 MB. Rotate `JWT_SECRET`, `SESSION_SECRET` and the owner password once a year.
* **Fonts** (Newsreader, Source Sans 3) are downloaded at build time and self-hosted in `out/`; nothing is fetched from Google when visitors load the site.
* **Admin accounts:** keep one OWNER and a spare. `npm --prefix backend run make-owner` resets an owner password.

# Kimaya landing pages — Vercel migration

Status as of **2026-11-30**: the migration is ready for a **protected Vercel preview**. It is **not ready for production**. See [Blockers](#13-preview-and-production-blockers).

This was a migration, not a redesign. The only things that changed are hosting ownership, the previous vendor's tracking, and the deployment hardening described below.

---

## 1. Selected migration base

| Item | Value |
|---|---|
| Working branch | `migration/vercel-setup` |
| Base | `origin/dev` @ `5a7c3f0` (Merge PR #16 "google ads tag maneger") |
| Original `main` | `0eb95db`, which is 71 commits behind dev. Dev contains every main commit. |
| Production | `https://contact.kimayahospitals.com`, served by Vercel on the previous vendor's account |

**Evidence that dev is what's live** (read-only inspection, 2026-11-30):
- All 8 live HTML documents are **byte-identical** to the dev source after normalising line endings.
- All 48 tracked CSS, JS, component and data text files served in production are byte-identical to dev.
- The rendered text, titles, meta tags, CTAs and map links are identical on all 8 pages at 3 viewports (24 of 24).

**Branches.** There are 15 remote branches. 14 of them are fully merged into dev. Only one has commits that are not in dev:

| Branch | Unmerged commit | Live? | Decision |
|---|---|---|---|
| `origin/fivicon` | `aa6aca7` "favicon changed": square favicons (`/favicon.ico`, `images/icon-{48,96,192,512}.png`), new `apple-touch-icon.png` and root-absolute icon links | **No.** `/favicon.ico` and `/images/icon-48.png` return 404 in production. | **Not merged.** Production still uses `images/logoasa.png`. It is a candidate post-migration improvement and needs approval. It branches from `e6b131d`, so it predates the phone CTA and Ads commits and would need a rebase. |

The latest required changes are all on dev and live: the Google Ads tag and GTM (`2dd2949`, `ce94377`), the phone CTAs set to 9550001642 (`f4991fb`), the footer (`913cccd`, `e6b131d`), the CTA-to-dialer change (`4377820`), the service images (`90e29e2`) and the content architecture (PR #8 and #9).

## 2. Architecture

The site is plain HTML, CSS and jQuery (Bootstrap 5.3.8, jQuery 3.7.1, Slick, WOW, Waypoints, CounterUp, Fancybox, Feather). There is no framework, and it uses no runtime npm dependencies.

```
index.html                 shell for "/", and the base template for every campaign page
components/<name>/*.html   shared sections. "/" loads them at runtime via js/app.js (fetch).
components/<name>/*.css    component styles, used by every page
data/treatments.json       per-campaign content (source of truth)
scripts/generate-static.js inlines components and treatments.json into <campaign>/index.html
scripts/build.js           verifies pages, builds the safe dist/ deployment output
scripts/lib/integration-policy.js  blocks previous-vendor and unapproved tracking
integrations.config.json   allowlist for future hospital-owned integrations (empty)
actions/                   booking.js (CTA logic), navigation.js, scroll-track.js
js/, styles/, css/, vendor/, fonts/, images/   public assets
```

## 3. The eight landing page routes

| # | URL | Source |
|---|---|---|
| 1 | `/` | `index.html`. Components are loaded at runtime. |
| 2 | `/fertility/` | generated from `treatments.json` → `fertility` |
| 3 | `/mtp/` | generated → `mtp` |
| 4 | `/uterus-fibroids/` | generated → `uterus-fibroids` |
| 5 | `/hysterectomy/` | generated → `hysterectomy` |
| 6 | `/myomectomy/` | generated → `myomectomy` |
| 7 | `/samhitha-campaign/` | generated → `samhitha-campaign` |
| 8 | `/generic-gynecology/` | generated → `generic-gynecology` |

Production behaviour, which this build preserves:
- `/x/`, `/x` and `/x/index.html` all return 200 with **no redirect**. Vercel's default static behaviour is kept (`cleanUrls: false`, no `trailingSlash` setting).
- Query strings (`utm_*`, `gclid`, `gbraid`, `wbraid`, `fbclid`) pass through untouched. There are no redirects at all.
- Unknown paths return a real **404**. There is no SPA rewrite.

## 4. Static generation workflow

```bash
npm run generate   # rebuild <campaign>/index.html from index.html + components/ + data/treatments.json
npm run build      # verify + produce dist/ (what Vercel serves)
npm run preview    # build, then serve dist/ at http://127.0.0.1:4000 (needs `npm ci` for http-server)
npm start          # serve the repo root at :3000 (development)
```

- I verified that regenerating reproduces all 7 committed campaign pages **byte-for-byte**, so they contain no manual edits that the generator would lose.
- `npm run build` **does not regenerate**. It fails if the committed pages differ from what the generator would produce. You then run `npm run generate`, review the diff and commit.
- A missing component template is now a hard error. Previously it printed a warning and silently dropped that section.
- `scripts/update-treatments-data.js` is a **stale legacy seed script**. Running it would wipe every campaign's `aboutDetailed.image` and `services.images`, which reverts the live imagery. It now refuses to run. Edit `data/treatments.json` directly instead.

### Adding a future landing page

1. Add a new top-level key to `data/treatments.json`, following an existing entry: title, metaDescription, hero, aboutIntro, aboutDetailed, doctors, howItWorks, services, whyChooseUs, testimonials, faqs. The key becomes the URL folder.
2. Put any new images under `images/` and reference them as `images/...`.
3. Add the page to `PAGES` in `scripts/lib/seo.js`, with its canonical key and an existing raster `og:image`. The generator and the build both refuse a page that has no entry.
4. Run `npm run generate`, then `npm run build`, and review the new `<key>/index.html`.
5. The generator replaces exact strings in the base template. If you edit the default copy in `components/*.html`, update the matching regex in `generate-static.js`, or the campaign override will silently stop applying.
6. Add the route to the test checklist below. It is added to `sitemap.xml` automatically, and indexing follows the host policy (§13).

## 5. Vercel configuration

`vercel.json` contains:
- Framework: none ("Other"). Build command `node scripts/build.js`. Output directory **`dist`**.
- Install step skipped, because the build uses Node built-ins only. Node 22 is set via `engines` and `.nvmrc`.
- Two mutually exclusive header rules on all paths. Every request matches exactly one, so nothing depends on how Vercel combines overlapping rules, which its docs don't specify:
  - `has` host `contact.kimayahospitals.com`: the security headers.
  - `missing` host `contact.kimayahospitals.com`, i.e. every other host: the same security headers plus `X-Robots-Tag: noindex, nofollow`. This fails closed.
- The security headers are:
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `X-Frame-Options: SAMEORIGIN`
  - a restrictive `Permissions-Policy`
- Rewrites for `/robots.txt` by host (§13).

**Mandatory before the first deploy:**
- Create the project under the hospital-owned Vercel team and connect `SaiManojYanamula/kimaya-landing-pages`.
- Turn on **Deployment Protection**: Vercel Authentication, or Password Protection for **all** deployments including production, until cut-over is approved. The standard-protection default leaves the production domain public.
- Do **not** add `contact.kimayahospitals.com` to the new project until the production blockers are cleared. DNS still points at the previous vendor's Vercel project.
- Indexing needs no environment variables, because it is controlled by the request host (§13).
- The consultation form's API needs `KLP_APPS_SCRIPT_URL` and `KLP_API_SECRET`, and optionally the Upstash variables (§16 and `.env.example`). These are server-only.

## 6. Previous vendor integration inventory

Taken from the source, the git history, and the public GTM container script (`gtm.js?id=GTM-N2PVH494`, container version 8). These are public identifiers, not credentials.

| Integration | Where | Trigger | What it sends | Ownership |
|---|---|---|---|---|
| Google Tag Manager `GTM-N2PVH494` | `<head>` and `<noscript>` iframe on all 8 pages. Added in `ce94377` by the vendor. | Page load | Loads the container below | **Unverified.** Added by the vendor (fronxai). |
| GTM tag: Google tag `AW-18364210146` | GTM, on `gtm.init` | Page load | Google Ads page tag | Unverified |
| GTM tag: Conversion Linker | GTM, on `gtm.init` | Page load | Stores `gclid`/`gbraid`/`wbraid` in first-party cookies | Unverified |
| GTM tag: **Ads conversion, WhatsApp click** | `AW-18364210146`, label `XIuS…tRE`, value 1 INR | `gtm.linkClick` where the URL matches `wa.me`, `api.whatsapp.com` or `web.whatsapp.com` | Conversion | Unverified |
| GTM tag: **Ads conversion, call click** | **`AW-18364274992`** (a *different* Ads account), label `O7wY…tRE` | `gtm.linkClick` where the URL contains `tel:` | Conversion | Unverified |
| Hard-coded gtag.js `AW-18364210146` | `<head>` on all 8 pages. Added in `2dd2949`. | Page load | `gtag('config')`. This duplicates the GTM Google tag. | Unverified |

The full labels are in `scripts/lib/integration-policy.js`.

**Not present** (checked in the source, generated pages, scripts and full git history): Google Analytics/GA4, Meta Pixel or Facebook tracking, Google Apps Script, Google Sheets, webhooks, CRM, form endpoints, call-tracking numbers, remarketing beyond the Ads tag, Clarity or Hotjar. **There are no forms on any page.** There are no custom `dataLayer` events. Scroll tracking (`actions/scroll-track.js`) is a UI carousel control, not analytics.

A tracking quirk exists in production today. On desktop, `booking.js` intercepts `tel:` clicks and opens WhatsApp instead. GTM's link-click trigger still fires, so a desktop "Book Consultation" click is counted as a **call** conversion in `AW-18364274992`, while the user actually lands in WhatsApp.

## 7. Removed integrations

- Removed from `index.html` (the template), and through regeneration from all 7 campaign pages: the GTM head snippet, the GTM noscript iframe, and the gtag.js `AW-18364210146` loader and config. Nothing else in the pages changed: 22 lines removed and a 4-line HTML comment added per page.
- **Regeneration cannot bring them back.** `generate-static.js` and `build.js` both stop with an error if the output contains:
  - any revoked vendor identifier (GTM/AW IDs, conversion labels, `fronxai`, `fronix`), or
  - any tracking ID or tracking/submission host not approved in `integrations.config.json`.
- There is no environment switch that can re-enable the vendor endpoints.

## 8. Future hospital-owned integrations (not created yet)

**Added (2026-12-12):** Google Analytics 4 tag `G-HDRWRET6NG` (gtag.js), placed immediately after `<head>` in `index.html` and generated into all 8 pages, one tag per page. It is approved in `integrations.config.json` (`approvedIds`, `approvedHosts: googletagmanager.com`, `approvedCalls: gtag`). It records page views only. The consultation form sends nothing to it, and names and phone numbers never reach Google Analytics. Previous-vendor IDs remain blocked.

To recreate equivalent measurement under **hospital-owned** accounts:
1. Create a hospital-owned GTM container, plus a Google Ads account or confirmed hospital access to the existing one.
2. Recreate: the Google tag, a Conversion Linker (this preserves `gclid`/`gbraid`/`wbraid`), a WhatsApp-click conversion and a call-click conversion. Consider firing the call conversion only for real `tel:` navigations (mobile), and recording desktop clicks as WhatsApp, to fix the quirk above.
3. Add the new IDs to `integrations.config.json`:
   - `approvedIds`, for example `GTM-XXXX`
   - `approvedHosts`: `googletagmanager.com`
   - `approvedCalls`: `gtag` if the page uses gtag directly
4. Add the snippet to `index.html`, run `npm run generate`, then `npm run build`.
5. Verify the conversions in Tag Assistant on the protected preview before production.

## 9. Existing CTA destinations

These were verified against production. All 8 pages are identical.

| CTA | Destination | Behaviour |
|---|---|---|
| Header "Book Consultation", hero CTA, doctor "Book your consultation", sticky "Appointment" | `tel:+919550001642` (`data-action="call"`) | **Mobile/tablet** (UA match or width ≤ 991px): native dialer. **Desktop**: intercepted, then opens `https://wa.me/919550001642?text=Hello, I would like to enquire…` in a new tab. |
| Sticky "WhatsApp" | `https://wa.me/919550001642` (new tab) | Direct link |
| Sticky "Google Maps" | `https://maps.google.com/?q=17.469186996664284,78.4169868132228` | New tab |
| Maps embeds (footer and reviews) | `maps.google.com/maps?q=17.4691…,78.4169…&output=embed` | iframes |
| "Read on Google" | `google.com/search?q=Kimaya+Gynec+Fertility+Center+reviews` | New tab |

Every page has 4–6 `tel:` links, and every one is **+91 95500 01642**. No other numbers appear. No contact details were changed.

## 10. Security audit

- `package.json` and `package-lock.json` are valid JSON. The only dependency is the dev dependency `http-server` (local serving). It has no install scripts.
- **npm audit:** there were 2 issues: `follow-redirects` (high) and `qs` (moderate), both transitive through `http-server`. `npm audit fix` (not forced) applied lockfile-only patch updates: follow-redirects 1.16.0 → 1.16.3 and qs 6.15.3 → 6.17.1. The result is **0 vulnerabilities**.
- **Vendored libraries:**
  - jQuery 3.7.1, Bootstrap 5.3.8, Font Awesome Free 7.0.0: current, with no known CVEs.
  - Slick 1.9.0, WOW 1.1.3, Waypoints 4.0.0, Fancybox 3.5.7, CounterUp, Feather: unmaintained but with no known exploitable CVEs for this usage. Fancybox is loaded but unused on these pages.
  - `vendor/js/script.min.js` is template glue code.
- **Gitleaks 8.30.1** (official release, SHA-256 checksum verified), run with `--redact`. **No leaks found** in:
  - the full history across all refs: 75 commits = 59 scanned + 16 merges, and all 16 merges contain no conflict-resolution content;
  - the working tree;
  - `dist/`.
- **Image metadata:**
  - `images/logoasa.png` (the favicon) carried XMP and EXIF metadata: an author name, Canva document IDs and a creator tool. I stripped it. Output pixels were verified identical.
  - No image contains GPS data.
  - The C2PA manifests (see §12) were **intentionally kept**.

## 11. Excluded deployment files

`dist/` holds 278 files. It is built from an **explicit allowlist**:
- the 8 pages, `css/`, `styles/`, `js/`, `actions/`, `vendor/js/`, `fonts/` and `components/`;
- only the 215 images the deployed files actually reference;
- three files generated by the build: `sitemap.xml`, `robots-production.txt` and `robots-preview.txt`. These are exempt from the `*.txt` rule.

`images/preview-banner.jpg` is no longer referenced, so it is no longer deployed. It was the purchased theme's marketing image ("Doccure Doctor Booking Template") and was used as the old `og:image`.

These are **excluded**, and the build fails if any of them appears in `dist/`:
- `.git*`, `.env*`, `.vercel`, `node_modules`
- `content-pdfs/`: 8 internal content briefs
- `scratch/`: extracted PDF text, including editorial notes
- `scripts/`, `data/treatments.json`
- `package*.json`, `*.md`, `*.pdf`, `*.txt` (except the two generated robots files), `*.zip`
- `vercel.json`, `integrations.config.json`
- `api/` (deployed by Vercel as a Function, never as a static file) and `apps-script/`
- 49 unreferenced template or stock images, including `patient20–27.jpg`

> **Current production exposure (previous vendor's deployment):** `/content-pdfs/*.pdf`, `/scratch/full_pdf.txt`, `/scripts/generate-static.js` and `/data/treatments.json` all return **200 publicly today**. In the new build they return 404, which the local test confirmed.

## 12. Content ownership and privacy concerns (need approval; nothing was altered)

1. **Patient-story photos** (`images/testimonials/1–10.svg`, shown as "Patient Story 1–10") are real clinical photographs of staff with newborns in a delivery or theatre setting. Written consent is needed from patients/guardians and the staff shown, for use in advertising.
2. **AI provenance.** 12 images carry signed Canva C2PA manifests declaring `compositeWithTrainedAlgorithmicMedia` (an AI-assisted composite):
   - testimonials 1, 2, 4–8, 10
   - achievements/18
   - parenthood-images/meera and meera-2
   - reviews/meera

   The hospital should confirm these are acceptable for medical advertising. The provenance data was deliberately **not** stripped.
3. **Testimonial attribution.**
   - The root and component testimonials ("Meera Sharma", "Priya Nair", "Anjali Desai") use generic silhouette avatars.
   - The campaign testimonials use initials or "Anonymized/Verified Patient".
   - The vendor's own content brief (`scratch/full_pdf.txt`) says testimonials were "marked for verification".

   Confirm each one is genuine and consented.
4. **Statistics.**
   - "10K+" appears identically on all 7 pages under different labels: Women Supported, Parenthood Journeys, Fibroid Patients Treated, and so on.
   - "12+ Years Experience", the counters 12+/13K+/9K+/13K+, "5.0 Google Rating" and "30+ verified reviews" also need checking.
   - The brief told the vendor to replace "XX+" placeholders with verified figures.

   Clinical sign-off is needed. Nothing was changed.
5. **Doctor profiles** (Dr. Samhitha Alukur, Dr. Juhul Patel): confirm the designations and photo consent.
6. **Award photos** (`images/achievements/*`) show identifiable third parties at events.
7. **Vendor attribution.** The footer shows the plain text "Made by NarrativeX". It was preserved because it is visible content. Decide whether to keep it.
8. **Image weight.** The SVG wrappers embed full-resolution photos: the testimonials are 34 MB and the achievements 18 MB. This is a pre-existing performance issue and was not changed.

## 13. SEO and indexing policy

**Before the migration**, the live site on all 8 pages had:
- no `meta robots`, no `X-Robots-Tag`, no canonical and no structured data;
- no `robots.txt` (404) and no sitemap (404).

The pages were therefore indexable. **That behaviour is preserved on the production domain.**

### Indexing (host-based, fail-closed)

| Request host | `X-Robots-Tag` | `/robots.txt` |
|---|---|---|
| `contact.kimayahospitals.com` | none, so indexable as today | `Allow: /` plus `Sitemap: https://contact.kimayahospitals.com/sitemap.xml` |
| any other host, e.g. `kimaya-landing-pages.vercel.app`, branch or preview `*.vercel.app` URLs, or any future alias | `noindex, nofollow` | `Allow: /`, with **no** sitemap |

- The noindex rule uses `missing: host = contact.kimayahospitals.com`. Every host is noindex unless it is the production domain. A new alias or preview URL can never become indexable by accident.
- These options are documented by Vercel:
  - `has`/`missing` with `type: "host"` on headers and rewrites;
  - static files take precedence over rewrites, so `dist/` must not contain `robots.txt`;
  - the first matching rewrite wins.
- Vercel does not document whether a plain host `value` must match exactly. Either way it matches `contact.kimayahospitals.com`. It could only also match another domain attached to this project that contains that string, such as a subdomain of it. Do not attach such domains.
- `/robots.txt` is not a file. `vercel.json` rewrites it to `robots-production.txt` only for the production host; every other host gets `robots-preview.txt`. If the rewrites ever stopped working, `/robots.txt` would return 404, and previews would still carry the noindex header.
- **Indexing needs no environment variables.** Nothing has to be switched on at cut-over. Production indexing starts automatically when `contact.kimayahospitals.com` is attached to this project and DNS points at it. Until then, every URL this project serves is noindex.
- Previews deliberately do **not** use `Disallow: /`. A Disallow would stop crawlers from fetching the page and seeing the noindex header, and a linked preview URL could still be listed as a bare URL. Previews are also behind Deployment Protection.
- `npm run build` fails if `vercel.json` loses these rules or exempts a different host, or if a page gains a `<meta name="robots">` tag.
- To make production noindex later, for example for paid-only pages, add `X-Robots-Tag` for the production host. That would be a deliberate policy change needing approval.

### Canonical URLs and Open Graph

These are set per page from `scripts/lib/seo.js`. The root page's tags live in `index.html`; the generator writes each campaign page's.

| Page | `canonical` and `og:url` | `og:image` |
|---|---|---|
| `/` | `https://contact.kimayahospitals.com/` | `/images/services/home/1.jpg` |
| `/<key>/` (7 campaigns) | `https://contact.kimayahospitals.com/<key>/` | `/images/services/<key>/1.jpg` |

- The `og:image` values are absolute production URLs to existing 800×600 photos already shown on each page. The SVG heroes cannot be used as `og:image`.
- `/x`, `/x/` and any `?utm_*`, `gclid` or `fbclid` variants keep returning 200 with no redirect. The canonical consolidates them, and the query strings stay intact for analytics.
- Unchanged: titles, meta descriptions, `og:title` and `og:description` (still the same generic text on every page), keywords, author, `twitter:card`, the favicon and all visible content.
- `sitemap.xml` is generated by the build and lists exactly the 8 canonical URLs. It is served on every host, and off production it carries the noindex header.

## 14. Preview and production blockers

**Before the protected preview**, all of which are done:
- [x] Vendor tracking removed and guarded
- [x] Safe `dist/` output
- [x] 0 npm audit vulnerabilities
- [x] Gitleaks clean
- [x] Regression tests pass
- [ ] Hospital-owned Vercel team created, with Deployment Protection on (§5)

**Before production**, all of which are open:
1. Hospital-owned GTM/Ads integrations created, approved in `integrations.config.json`, and conversions verified on the preview. **Until then, Ads campaigns pointing at the new deployment would record no conversions.**
2. Confirm who owns `AW-18364210146` and `AW-18364274992`. If they belong to the hospital, they can be re-approved by removing them from `REVOKED`. That needs explicit approval.
3. Content approvals from §12: patient photo consent, AI-image acceptability, testimonials, statistics, doctor credentials, the NarrativeX credit.
4. Indexing: implemented as host-based and fail-closed (§13). No action is needed at cut-over beyond attaching the domain. After cut-over, check the deployed headers, `/robots.txt` and `/sitemap.xml`, and submit the sitemap in Google Search Console (hospital-owned property).
5. A favicon decision on the `fivicon` branch.
6. Cut-over plan: add the domain to the new project, lower the DNS TTL, change DNS, verify, then ask the previous vendor to remove the domain from their project. **Until DNS moves, the old deployment keeps serving the exposed internal files listed in §11.**
7. After DNS moves, revoke the previous vendor's access (GitHub, GTM, Ads) through the hospital's process. This was not done as part of the migration.

## 15. Final testing checklist

These were run locally against `dist/` with a Vercel-equivalent static server, the pre-migration HEAD build, and live production (read-only, with all tracking hosts blocked):

| Check | Result |
|---|---|
| 8 routes × desktop (1440), tablet (768, iPad UA), mobile (iPhone 13) | 24/24 HTTP 200 |
| Rendered text, titles, meta, h1, CTAs, maps, favicon: live vs dist | 24/24 identical (counters normalised) |
| Full-page screenshots: pre-migration vs dist | Same page heights at every viewport. The only pixel differences are the stat counters captured mid count-up animation. |
| Console errors / page errors / failed requests (dist) | 0 / 0 / 0 |
| Requests to tracking hosts (dist) | 0. Production makes 2 per page load (gtm.js, gtag/js). |
| External hosts contacted (dist) | `fonts.googleapis.com`, `fonts.gstatic.com`, plus the Google Maps iframes |
| Functional tests (desktop and mobile × 8 pages, 120 checks) | 112 pass. The baseline gives the identical result. |
| Campaign params `utm_*`, `gclid`, `gbraid`, `wbraid`, `fbclid` | Preserved on all routes |
| Excluded paths (`content-pdfs`, `scratch`, `scripts`, `data`, `package.json`, `.git`, `.env`, `*.md`, `vercel.json`, unreferenced images) | 404 |
| Generator re-run | Reproduces the committed pages. Restoring the vendor tags makes it exit 1 and write nothing. |

The functional checks were:
- desktop call CTA → WhatsApp fallback;
- mobile call CTA → native `tel:`;
- sticky CTA destinations;
- FAQ accordion;
- scroll-track arrows;
- counters;
- mobile menu open/close;
- the reviews link and map embed.

The 8 "failures" are the awards row on desktop: it fits the viewport, so its arrows are hidden by design. The patient-story row scrolls correctly.

The tests used no real calls, WhatsApp messages, form submissions or tracking hits: `window.open` was stubbed, external navigations were cancelled, and tracking requests were aborted.

**Still to verify on the protected Vercel preview** (cannot be emulated locally):
- the real Vercel routing and headers (`curl -I` each route plus an unknown path);
- that Deployment Protection is enforced;
- a manual mobile-device check of the dialer and WhatsApp hand-off, without completing a call or message.

## 16. Consultation enquiry form

There is one shared implementation for all 8 pages:
- **Markup:** in `components/hero/hero.html`. The root page loads it at runtime; the generator inlines it into the 7 campaign pages.
- **Styles:** `components/hero/consultation-form.css`. Rules are scoped to `.kimaya-consult*`, except the hero container positioning rule (≥ 1400px) and the back-to-top offset applied while the mobile callback bar shows.
- **Behaviour:** `actions/enquiry.js`.
- **Backend:** one Vercel Function, `api/enquiries.js`, which calls a Google Apps Script Web App, `apps-script/Code.gs`.

**Layout:**

| Width | Form position |
|---|---|
| ≥ 1400px | compact card on the right of the hero |
| 992–1399px | compact strip under the hero text card, so the photo is not hidden |
| < 992px | card below the hero content |

**Sticky behaviour** (`actions/enquiry.js`, once the hero has scrolled out of view):
- **< 992px:** a fixed "Request a Call Back" bar sits at the bottom of the screen. Tapping it scrolls back to the hero form and focuses Name. While the bar shows, the existing back-to-top button moves up above it.
- **≥ 992px:** the same form node floats bottom-right. It is moved to `<body>` while floating, because the hero section is its own stacking context, and is returned to its placeholder afterwards; typed values are kept. × minimises it to a pill, and the pill reopens it.
- Both disappear when the user scrolls back to the hero. They never cover the header, Call/WhatsApp/menu buttons or back-to-top, and no control is left permanently underneath at the end of the page.

No other section, image, colour, CTA or SEO setting changed.

**Flow:**
1. The browser sends `POST /api/enquiries` (same origin, JSON).
2. The function validates the request, applies the rate limit, derives the submission ID and sends an HMAC-signed request to Apps Script.
3. Apps Script verifies the signature, timestamp and single-use nonce, takes the lock and checks for a duplicate.
4. It appends the row with status `Pending` and returns a signed confirmation.
5. The function returns success, and the browser shows the thank-you message.
6. The email is attempted after the save. Failures are retried by a 15-minute trigger, up to 5 attempts.

**Setup:** see [`apps-script/README.md`](apps-script/README.md). It covers the spreadsheet ID, Script Properties, the secret, MailApp authorisation, the Web App deployment, the retry trigger and the Vercel variables.

**Security controls:**
- same-origin JSON only, an 8 KB body limit, and strict server-side validation;
- a honeypot field and an allow-list of the 8 routes;
- **Rate limits:**
  - per IP, 5 per 10 minutes, in memory, plus optionally Upstash for a persistent limit;
  - in Apps Script, shared across all requests: per IP hash, per phone and global.
- idempotent submission IDs and a 10-minute duplicate window;
- an HMAC request and response with a ±5-minute timestamp and replay protection;
- a 15-second upstream timeout;
- generic error messages, no personal data in logs, and no secrets in browser code;
- formula-injection-safe plain-text cells.

**Limitations:**
- The in-memory limiter applies only within a single serverless instance; it is not a global limit. The Apps Script limits are global but depend on CacheService, which can evict entries early.
- A rare duplicate email is possible; see the Apps Script README.
- MailApp acceptance is not proof of inbox delivery.
- The consent and privacy text under the form needs hospital approval.
- The form adds no analytics or conversion tracking, and sends no personal data to any third party other than Google (the hospital's own Sheet and MailApp).

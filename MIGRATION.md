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
3. Run `npm run generate`, then `npm run build`, and review the new `<key>/index.html`.
4. The generator replaces exact strings in the base template. If you edit the default copy in `components/*.html`, update the matching regex in `generate-static.js`, or the campaign override will silently stop applying.
5. Add the route to the test checklist below. Indexing follows the site policy (§11).

## 5. Vercel configuration

`vercel.json` contains:
- Framework: none ("Other"). Build command `node scripts/build.js`. Output directory **`dist`**.
- Install step skipped, because the build uses Node built-ins only. Node 22 is set via `engines` and `.nvmrc`.
- Headers on all paths:
  - `X-Robots-Tag: noindex, nofollow`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `X-Frame-Options: SAMEORIGIN`
  - a restrictive `Permissions-Policy`

**Mandatory before the first deploy:**
- Create the project under the hospital-owned Vercel team and connect `SaiManojYanamula/kimaya-landing-pages`.
- Turn on **Deployment Protection**: Vercel Authentication, or Password Protection for **all** deployments including production, until cut-over is approved. The standard-protection default leaves the production domain public.
- Do **not** add `contact.kimayahospitals.com` to the new project until the production blockers are cleared. DNS still points at the previous vendor's Vercel project.
- Set no environment variables. None are needed.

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

`dist/` holds 276 files. It is built from an **explicit allowlist**: the 8 pages, `css/`, `styles/`, `js/`, `actions/`, `vendor/js/`, `fonts/` and `components/`, plus only the 216 images the deployed files actually reference.

These are **excluded**, and the build fails if any of them appears in `dist/`:
- `.git*`, `.env*`, `.vercel`, `node_modules`
- `content-pdfs/`: 8 internal content briefs
- `scratch/`: extracted PDF text, including editorial notes
- `scripts/`, `data/treatments.json`
- `package*.json`, `*.md`, `*.pdf`, `*.txt`, `*.zip`
- `vercel.json`, `integrations.config.json`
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

Production today, all 8 pages: there is no `meta robots`, no `X-Robots-Tag`, no canonical, no structured data, no `robots.txt` (404) and no sitemap (404). **The pages are effectively indexable by default.** That looks like an omission rather than a decision.

Preserved unchanged:
- titles and meta descriptions, which are unique per page
- the keywords and author meta
- the OG tags
- the favicon (`images/logoasa.png`)

Pre-existing issues, preserved:
- `og:url` is `https://kimaya.com` on every page, which is not the hospital's domain.
- `og:image` is relative (`images/preview-banner.jpg`), so it is broken on the campaign sub-paths.
- `og:title` is generic.
- `/x` and `/x/` both return 200 with no canonical, so duplicate URLs exist.

**Migration policy:**
- Every deployment sends `X-Robots-Tag: noindex, nofollow` from `vercel.json`.
- No `robots.txt` is served. A `Disallow` would stop crawlers from seeing the noindex.
- Google Ads landing-page review and AdsBot are not blocked by `X-Robots-Tag`.
- At cut-over, the hospital must **explicitly decide** the indexing policy (recommended: keep the paid-campaign pages noindex). Removing or adjusting the header is a deliberate `vercel.json` change that needs approval.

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
4. Indexing policy decision (§13).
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

# Roadmap

Each unit is one branch and one PR. Tick a unit when its PR merges. The reasons behind each unit, and the owner's request word for word, are in [`docs/owner-requests/2026-12-17.md`](owner-requests/2026-12-17.md).

**Ground rules for every unit**
- **Copyright:** show references, headlines, links and our own writing only. Never republish copyrighted verse text, bios or articles. Open-licence summaries (such as Wikipedia, CC BY-SA) must show attribution and a link.
- **Fallbacks:** adapters never throw. If a source is down, the card shows a fallback with `restricted: true` and the site still renders.
- **Checks:** CI (lint, typecheck, test, build) must pass, and new cards are checked against real data on the Vercel preview before merging.

## Phase 1 — Owner requests (2026-12)

3 requests → 9 units.

- [x] **Unit 0 — Roadmap in the repo.** This file and the triage log.
- [x] **Unit 1 — Security and framework upgrade.** (L)
  - Upgrade to Next 16 and React 19. Use a flat ESLint config, since `next lint` is removed. Bump Vitest and Testing Library to match.
  - Changes the upgrade forces: calendar route params become a Promise, and `middleware.ts` becomes `proxy.ts`. Remove `swcMinify` and `experimental.serverActions` from `next.config.mjs`.
  - Remove the unused `next-pwa`, `next-intl` and `zustand`.
  - Hardening:
    - Limit `images.remotePatterns` to an explicit list of hosts.
    - Remove `'unsafe-eval'` from the CSP in production.
    - Give the rate limiter a real `matcher` (`/api/:path*`).
    - Fill in the `SECURITY.md` contact.
  - Automation: add Dependabot for npm and Actions, run CI on pushes to `master`, and fail CI on `npm audit --omit=dev --audit-level=high`.
  - **Done when:** `npm audit --omit=dev` shows no high or critical issues.
- [x] **Unit 2 — The site refreshes itself daily.** (M)
  - Add `getTodayBundle(date)` in `lib/today.ts` and use it on every page and route that currently copies the adapter calls.
  - Work out "today" in `SITE_TIMEZONE` (default `America/New_York`), and read `?date=` as a local date.
  - Add a `vercel.json` cron that calls `/api/cron/prewarm`, protected by `CRON_SECRET`. After warming the caches it calls `revalidatePath('/')`.
  - Wire `lib/config/env.ts` into startup.
  - Fix the README, which documents `REDIS_URL` although the cache uses the `UPSTASH_*` variables.
- [x] **Unit 3 — Real liturgical day and saint of the day.** (M)
  - Compute season, rank, colour and feasts with `romcal`. Keep `simpleLiturgicalDay` as the fallback, and fix its Advent start.
  - The saint comes from the day's celebration, with an attributed Wikipedia summary and a link to a Catholic source. A weekday with no saint shows "Weekday in <season>".
- [x] **Unit 4 — Real reading references.** (M)
  - Read the day's citations from the USCCB readings page: first reading, psalm and refrain, second reading, Gospel.
  - Link to that exact page. Never store or show the verse text.
  - The reflection stays our own writing, rotated by season from `data/reflections.json`.
- [x] **Unit 5 — Catholic news headlines.** (M)
  - Add `lib/adapters/news.ts`, which reads RSS from Vatican News, CNA and National Catholic Register (confirm the feed URLs while building).
  - Show headline, source, date and link only, de-duplicated, the 6–8 newest, cached for an hour.
  - Add a "Catholic News" card.
- [x] **Unit 6 — Prayers and devotions.** (M)
  - **Prayer of the day:** public-domain prayers chosen by season.
  - **Angelus:** a countdown with an optional notification.
  - **Novenas:** work out which are running from the liturgical calendar.
  - **Liturgy of the Hours:** link to the real page for the date and remove the fake audio links.
  - **Rosary:** add meditations we write ourselves.
- [x] **Unit 7 — Widgets and "On this day".** (M)
  - Make the `/widgets` tiles real, using live data.
  - **History:** dated entries in `data/history.json`.
  - Add more quotes and catechism entries.
- [x] **Unit 8 — PWA, sharing image, RSS export, accessibility in CI.** (M)
  - **PWA:** real icons, plus a Serwist service worker with an offline page.
  - **Link sharing:** an OpenGraph image, and `metadataBase` set to the production domain.
  - **RSS:** `/feed.xml`, controlled by `features.ui.rssExport`.
  - **Testing:** axe accessibility checks in Playwright, and `webServer` in the Playwright config so the end-to-end tests run in CI.
  - **Error tracking:** Sentry stays optional, behind `SENTRY_DSN`.

## Phase 2 — Owner requests (2026-12)

- [x] **Unit 9 — Parish finder.** (L)
  - `/parishes`: search with "Use my location" or a ZIP code/city, within 5, 10, 25 or 50 miles. Results come from OpenStreetMap.
  - **Times:** for each parish, Claude (Haiku) reads the parish's own website for Mass, confession and holy-day times, cached for a week.
  - **More:** the parish's RSS headlines and bulletin link, and the US holy days of obligation.
  - **My parish:** saved in the browser and shown at the top of the page.
  - **Navigation:** Today / Find a Parish / Widgets.
  - Before merging, check real parishes on the Vercel preview, with `ANTHROPIC_API_KEY` set.
- [x] **Unit 10 — Parish times without the Anthropic API.** (M)
  - **Pattern-matching fallback (`lib/parishes/ruleExtract.ts`):** used when there is no key, the hourly cap is reached, or Claude can't read the pages. Results are marked `method: 'rules'` and come with a "may be wrong" notice.
  - **MassTimes.org:** a link on every parish card. Link only; nothing is copied.
  - Check against real parishes on the live page with no key set.
  - **Later:** a link that searches MassTimes.org near the parish. Its search link format couldn't be checked from the dev sandbox, so for now the link goes to the home page.

## Phase 3 — Reliability

- [ ] **Unit 11 — Reliability review.** (M)
  - Check every card against the live site and its sources.
  - **Readings:** USCCB's bot check blocks most requests from Vercel, so the card showed only the link. Retry the bot check, then fall back to a saved table of citations (`data/readings.json`, built by `scripts/harvest-readings.mjs`).
  - **Parish search:** Overpass never answers from Vercel, so each new search waited about 24 s for the backup. Skip a failed server for 10 minutes.
  - **Rosary:** the Joyful mysteries every day of the Christmas Octave.

## Not planned yet

- **Prayer intentions** (`features.ui.prayerIntentions`). Collecting submissions needs storage and moderation, so it needs an architecture decision first.

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Node 22.x is required (`engines: >=22 <23`). Use npm (`npm ci`).

```bash
npm run dev          # Next.js dev server on http://localhost:3000
npm run build        # production build (CI runs this too)
npm run lint         # eslint . (flat config in eslint.config.mjs)
npm run typecheck    # next typegen && tsc --noEmit, then the service worker (sw/tsconfig.json)
npm test             # vitest run (unit tests only: tests/unit/**/*.test.ts)
npx vitest run tests/unit/easter.test.ts      # single test file
npx vitest run -t "readings returns"          # single test by name
npm run test:e2e     # Playwright + axe; starts `npm run dev` itself (or reuses one); with CI=1 it runs `npm run start`, so build first
```

CI (`.github/workflows/ci.yml`, on pull requests and pushes to `master`) runs: `npm ci` → `npm audit --omit=dev --audit-level=high` → lint → typecheck → test → build → Playwright e2e + axe accessibility checks against the production build (`CRON_SECRET` set to a throwaway value). The Husky `pre-push` hook runs lint + typecheck + test. Husky install is skipped in CI via `is-ci` in the `prepare` script.

## Architecture

Next.js 16 (React 19) App Router app that assembles a daily bundle of Catholic content (liturgical day, Mass readings, saints, rosary, Liturgy of the Hours, history, quote, catechism, novenas). Shape of the bundle is `TodayBundle` in `lib/types.ts`.

**Adapters (`lib/adapters/*.ts`)** are the core pattern. Each exports `getByDate(date: Date)` (novenas: `getActive`) and follows the same flow:
1. Check cache via `cacheGet` with a key like `<source>:<YYYY-MM-DD>` (`toISODate` from `lib/utils/date.ts`).
2. If the source is enabled in `lib/config/features.ts` and configured in `lib/config/sources.ts`, fetch/build data; otherwise use a local fallback (`data/*.json`, or computed values like `simpleLiturgicalDay` in `lib/utils/seasons.ts`).
3. On any error, return a safe fallback object — adapters should never throw. Fallback/link-only results set `restricted: true`.
4. `cacheSet` with a per-adapter TTL.

Outbound requests go through `fetchWithTimeout` (`lib/utils/http.ts`), which adds a timeout and the site's `User-Agent` (Wikimedia requires one).

**Content licensing rule:** copyrighted sources (USCCB readings, Universalis hours, etc.) must not be republished. Adapters return references + an outbound link + an original reflection, with `canDisplayFullText: false` / `restricted: true`. Preserve this when touching adapters; unit tests in `tests/unit/adapters.test.ts` assert it.

**`getTodayBundle(date)` in `lib/today.ts` is the only caller of the adapters.** It runs them in parallel, swaps in a per-section fallback if one throws, and returns `{ bundle, failed }`. Everything else uses it: `app/page.tsx` and `app/calendar/[yyyy]/[mm]/[dd]/page.tsx` (both render `components/DayCards.tsx`), `app/api/today/route.ts` (JSON; 206 + `degraded` when a section fell back, 400 for a bad `?date=`), `app/health/route.ts`, and `app/api/cron/prewarm/route.ts`. Adding a content source means: adapter → `lib/today.ts` → `TodayBundle` in `lib/types.ts` → a card in `DayCards.tsx`.

**"Today" and the daily refresh.** Dates are calendar days in `SITE_TIMEZONE` (default `America/New_York`): use `todayInZone()` / `parseISODate()` / `parseCalendarDate()` from `lib/utils/date.ts`, never `new Date()` or `new Date('YYYY-MM-DD')` (the server runs in UTC). `vercel.json` runs `/api/cron/prewarm` at `10 5 * * *` UTC; it requires `Authorization: Bearer $CRON_SECRET` (`lib/cron.ts`; without a secret it is open only outside production), warms 7 days of caches and calls `revalidatePath('/')`. Pages also `revalidate = 900`.

**Pure utilities** in `lib/utils/` (`easter.ts`, `seasons.ts`, `rosary.ts`, `date.ts`, `calendar.ts`, `saints.ts`) hold the liturgical-calendar logic and are what most unit tests cover.

**Liturgical calendar.** `lib/utils/calendar.ts` computes the US General Roman Calendar offline with `romcal` 1.3 (pinned; v3 is still pre-release; local types in `types/romcal.d.ts`), with Ascension moved to Sunday. It feeds the liturgical adapter and the saint adapter. `simpleLiturgicalDay` (`seasons.ts`) is the season-only fallback; a unit test checks it agrees with romcal on every day of 2025–2027. The saint adapter adds a Wikipedia REST summary excerpt, which is CC BY-SA, so it must keep its `attribution` (shown on the card). Feasts whose plain name is a Wikipedia disambiguation page (Epiphany, Corpus Christi, All Saints…) are mapped to the feast's article in `FEAST_ARTICLES` (`lib/utils/saints.ts`). The adapter also links to Vatican News's saints page for the date. A day with no saint returns one `kind: 'day'` entry ("Weekday in <season>", or the Sunday's name).

**Mass readings.** `lib/adapters/readings.ts` fetches the USCCB page for the date (`usccbReadingsUrl` in `lib/utils/usccb.ts`) and `parseReadingsPage` reads only the headings (`h3.name`) and citation links (`p.address`), never the reading text, and no psalm refrain (it is lectionary text). Christmas lists its Masses instead of readings, so the adapter follows "Mass during the Day". USCCB shows a 403 "Checking connection" bot check to many requests at random, and to most from Vercel. So `fetchReadings` retries a bot check up to 3 times. If that fails, the adapter uses `data/readings.json`: citations and titles only, saved from USCCB's pages by `scripts/harvest-readings.mjs` (slow on purpose, resumable; run `NODE_USE_ENV_PROXY=1 node scripts/harvest-readings.mjs <from> <to>` behind a proxy). The table currently ends on **2027-05-03**; extend it before then (USCCB publishes about a year ahead) and update that date here and in the roadmap. Only with neither does the card fall back to the link alone, log a `[readings]` warning and retry after an hour. The reflection is our own, from `data/reflections.json` by season. Fixtures in `tests/fixtures/usccb/` are real pages with the reading text removed; keep it that way.

**News.** `lib/adapters/news.ts` (`getLatest()`, not per date) reads the RSS feeds in `newsFeeds` (`lib/config/sources.ts`: Vatican News, EWTN News, National Catholic Register) with `fast-xml-parser` (`lib/utils/rss.ts`), keeps only headline, https link on the publisher's own host, source and date, removes duplicate stories, and caches the newest 8 for an hour. A dead feed is skipped with a `[news]` warning. NCR forbids unlicensed commercial use of its feed: the site is non-commercial; if that changes, license or drop it.

**Prayers and devotions** are computed offline, with no fetch. Prayer of the day: `prayerForDate` (`lib/utils/prayers.ts`) picks from `data/prayers.json` (public-domain texts or our own translations only; never a modern copyrighted translation such as ICEL), a seasonal prayer every other day. `AngelusCountdown` (client component, home page only) counts down to 6:00/12:00/18:00 in the visitor's time (`nextAngelus`), offers an opt-in browser notification while the tab is open, and becomes the Regina Caeli in Easter. `RemindersCard` (client, home page only) adds opt-in reminders: 7 PM the evening before a holy day of obligation, and an hour before a chosen weekend Mass at the saved parish. Their timing is in `lib/reminders/schedule.ts` (pure); the permission hook, the localStorage store and `useScheduledNotification` (re-checks at least every 15 minutes, so far-off and throttled reminders still fire) are in `lib/reminders/notify.ts`, shared with the Angelus. Settings are `localStorage.reminders` and `localStorage.angelusReminder`; like the Angelus, reminders only arrive while the site is open. Novenas (`lib/utils/novenas.ts`) are the nine days before each feast in its list, movable ones counted from Easter. Hours (`lib/adapters/hours.ts`) link to Universalis's US pages per date, but its free site serves only yesterday to a week ahead, so dates outside today..today+6 get its `today.htm` link and a note. Rosary meditations in `lib/utils/rosary.ts` are our own; Sundays of Advent/Christmas are Joyful and of Lent Sorrowful, and every day of the Christmas Octave (Dec 25–Jan 1) is Joyful. `/rosary/[set]` (four static pages; `/rosary` redirects to today's set; linked from the rosary card) prays it step by step with `components/RosaryStepper.tsx`: the opening, five decades and the closing from `rosarySteps`, the prayer texts in `data/prayers.json` under `rosary` (traditional public-domain wording only), and a bead counter that works by touch and keyboard. Nothing is stored.

**History, quote, catechism and widgets.** These are static data, rotated or looked up offline. History (`lib/utils/history.ts`) shows the `data/history.json` entries for the date's `MM-DD`, or else those on the nearest date within a week (the card then shows their date). The texts are our own one-line summaries. Quote and catechism rotate one entry per day with `pickForDate` (`lib/utils/daily.ts`). Catechism entries are our own summaries with a paragraph number, never the Catechism's copyrighted text, and the card links to the Vatican's edition (`sources.catechism`). `/widgets` renders compact tiles from the same `getTodayBundle`.

**Month view and fasting.** `/calendar/[yyyy]/[mm]` (`/calendar` redirects to this month; years 1900–2199) is a grid of the month computed offline by `monthCalendar` (`lib/utils/month.ts`): each day in its liturgical colour, naming solemnities, feasts, Sundays and memorials, the day a season begins, holy days of obligation, and fasting. It is a list on small screens. Fasting follows the US rules in `fastingFor` (`lib/utils/fasting.ts`): fast and abstinence on Ash Wednesday and Good Friday, abstinence on the Fridays of Lent unless a solemnity falls on one; other Fridays are not marked. The hero card on every day page shows the fasting notice and links to its month. The sitemap lists the month pages from a year back to a year ahead.

**Parish finder (`/parishes`, `lib/parishes/`).** This is not an adapter and not part of `getTodayBundle`. `components/ParishFinder.tsx` (client) calls two routes:
- `POST /api/parishes/search` takes `{lat, lon, radius}` or `{q, radius}`. It is a POST so that locations stay out of URLs and logs. Coordinates are rounded to 2 decimals. ZIP/city lookups use Nominatim (`geocode.ts` via `nominatim.ts`: requests at least 1.1 s apart per instance, cached 30 days), and the churches come from Overpass (`directory.ts`: `denomination=catholic|roman_catholic`, sorted by distance, cached 24 hours). Public Overpass servers are unreliable: overpass-api.de refuses some cloud addresses, and mirrors return HTML error pages with status 200. So `overpass()` POSTs to each of `OVERPASS_ENDPOINTS` in turn within 22 s and accepts only JSON with `elements`. A server that fails is marked down in the cache for 10 minutes (`overpass:down:<host>`) and skipped, so after an outage searches go straight to the backup instead of waiting 22 s each. If they all fail, `findParishes` falls back to Nominatim's 40 best "catholic church" matches in the area, marks the result `partial` (the page says some may be missing) and caches it for 1 hour only. Don't put a count limit on the Overpass `out` statement: it would cut the list before sorting by distance.
- `GET /api/parishes/[id]` takes an OSM id such as `way-123` and calls `getParishDetails` (`details.ts`). That re-reads the church from OSM (Nominatim `lookup` first, then Overpass) and fetches **only the website OSM lists for it**, never a URL from the request. It then reads up to 2 schedule pages plus the home page (`html.ts`), the bulletin link and RSS headlines (`parseFeed`). Claude extracts the times (`extract.ts`: `claude-haiku-5-5`, `messages.parse` with the zod schema in `schema.ts`, effort `low`), and `cleanSchedule` validates them again.

Results are cached for 7 days (1 day for failures), and new extractions are capped at `EXTRACTIONS_PER_HOUR`. When Claude isn't used, `ruleExtract.ts` reads the same page texts with plain patterns instead. That happens with no `ANTHROPIC_API_KEY`, with `features.sources.parishSchedules` off, when the hourly cap is reached, or when Claude returns an error. It works like this:
- A time counts only when it has a day and a section that says what it is (Mass, confession or holy day). Lines with dates or one-off events are skipped, and so are office hours, rosary and similar.
- Its confidence is never `high`.
- `ParishDetails.method` is `'ai'` or `'rules'`, and the UI shows a "may be wrong" notice for `'rules'`.
- Rule results are cached for 7 days, like AI results.
- If the rules find nothing either, the status stays `disabled`, `busy` or `unreadable`.
- **My Parish on Today** (`components/MyParishCard.tsx`, client, home page only): reads the parish saved on `/parishes` and `GET /api/parishes/[id]`, and shows the next Mass, confession and holy day of obligation. `lib/parishes/next.ts` works these out from the weekly schedule on the visitor's own clock, after mount. The saved-parish store (`localStorage.myParish`) and the details fetch cache are shared with `ParishFinder` in `lib/parishes/client.ts`; status messages and time formatting are in `components/parishText.ts`.

Each parish card also links to MassTimes.org's home page, as a link only.

Every parish-site request goes through `safeFetch` (`fetchSite.ts`). It accepts only http(s) on the default ports, checks addresses in the socket's own DNS lookup (`guardedLookup`, which blocks private, loopback and link-local ranges), follows at most 3 redirects (each re-checked), stops after 6 s or 1.5 MB, accepts only the expected content types, and honours robots.txt (`robots.ts`). Keep all of that when you change it.

Licensing: parish news is headlines and links only, and times are facts. The page credits OpenStreetMap (ODbL). `lib/utils/holyDays.ts` holds the US holy days of obligation, with the Saturday/Monday rule and the Dec 8-on-Sunday rule. The details response includes the next few. Unit tests fake the site with a `Getter` and the model with `setExtractionClient`, and use synthetic pages from `tests/fixtures/parishes/`. The e2e test mocks both routes and blocks the service worker, because `page.route` can't see requests the worker makes.

Unit tests run with `fetch` stubbed to fail (`vitest.setup.ts`), so a test that needs a response must mock it.

**Look and theme.** Colours are CSS variables written by `themeCss()` (`lib/theme.ts`) into a `<style>` in `app/layout.tsx`. There is a light scheme and a dark one, chosen by `prefers-color-scheme`; nothing is stored. Tailwind names them (`bg-page`, `bg-surface`, `bg-inset`, `border-line`, `text-fg`, `text-soft`, `text-muted`, `text-link`, `bg-lit`, `text-lit-ink`; `tailwind.config.ts`), so don't use raw palette classes such as `text-neutral-400`. The liturgical colour comes from a `data-lit="<color>"` attribute: on `<html>` for today's (the header band), and on `DayCards`'s grid for the page's date. White shows as gold, and rose is used on Gaudete and Laetare. `tests/unit/theme.test.ts` checks every text/background pair against WCAG AA, and axe runs in both schemes (`tests/e2e/a11y.spec.ts`). Add a colour in `lib/theme.ts`, not in CSS. The serif (EB Garamond, `next/font/google`, self-hosted at build, so the CSP needs no change) is used for headings and for `.prayer` text (prayers, rosary, quote). `DayCards` opens with the hero card (date, celebration, colour, rank, season), then readings and saint. The OG image uses the same tokens.

**Site, PWA, sharing and feed.** Absolute URLs come from `siteUrl()` (`lib/config/site.ts`: `SITE_URL`, default `https://catholicdailyhub.vercel.app`), used by `metadataBase`, `app/sitemap.ts`, `app/robots.ts` and the feed. The manifest is `app/manifest.ts`, with icons in `public/icons/` (drawn from `public/icons/icon.svg`; `app/icon.svg` and `app/apple-icon.png` are the favicons). The service worker is `sw/sw.ts` (Serwist, network-first pages, `/offline` as the fallback). `app/serwist/[path]/route.ts` bundles it with esbuild and serves it at `/serwist/sw.js`. Only production registers it (`SerwistProvider` in `app/layout.tsx`), so test offline behaviour with `npm run build && npm run start`. `app/opengraph-image.tsx` draws today's celebration in its colour with `next/og`. `/feed.xml` (`features.ui.rssExport`, `lib/utils/feed.ts`) lists the last 7 days. It is built offline from the calendar and our own data, with only a link to the readings. Outside `getTodayBundle`, use the offline helpers (`liturgicalDayOffline`, `pickForDate`, `historyForDate`), not the adapters. The layout has a `SiteNav` (Today / Find a Parish / Widgets). Sentry (`instrumentation.ts`) loads only when `SENTRY_DSN` is set, reports server errors only, and collects nothing about visitors.

**Caching (`lib/utils/cache.ts`):** in-memory Map, plus Upstash Redis lazily imported only when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set. Pages/routes also use ISR (`revalidate = 900`).

**Env validation:** `instrumentation.ts` validates env with zod (`lib/config/env.ts`) when the server starts; an invalid value (e.g. a bad `SITE_TIMEZONE`) stops startup, and a missing `CRON_SECRET` in production logs a warning.

## Roadmap

Work is planned in `docs/ROADMAP.md`: one unit = one branch and one PR, ticked when it merges; the owner's original requests are in `docs/owner-requests/`. Its ground rules (no copyrighted text, adapters never throw, CI green, new cards checked against real data on the Vercel preview) apply to every change. Every unit of Phase 1 is done. Phase 2 (parish finder, Units 9–10) is done. Phase 3 is the reliability review (Unit 11). Phase 4 (Units 12–20) covers the look and everyday use, with its own extra rules: offline first, personal data only in `localStorage`, and WCAG AA contrast. "Not planned yet" lists what needs a decision first.

## Repo conventions / gotchas

- Use `next.config.mjs` only; `next.config.ts` is gitignored to keep it from coming back.
- `proxy.ts` (Next 16's name for middleware) rate-limits `/api/*` per IP when `RATE_LIMIT` is set; in-memory only, so limits are per serverless instance.
- Route `params` are a `Promise` in Next 16 — `await params` in pages and `generateMetadata`.
- `next-env.d.ts` is generated and gitignored; `npm run typecheck` regenerates it via `next typegen`.
- npm 10 crashes resolving the dependency tree (`Cannot read properties of null (reading 'edgesOut')`); regenerate `package-lock.json` with `npx npm@11 install` if that happens. `npm ci` with npm 10 works fine.
- `@/*` resolves to the repo root (tsconfig paths + vitest alias).
- Vitest (`vitest.config.mts`) uses jsdom and `vitest.setup.ts`; coverage thresholds (80%) apply to `lib/**`. Playwright tests live in `tests/e2e/` and are excluded from Vitest.
- Line endings: `.gitattributes` forces LF for `*.sh`, `.husky/*`, `*.md`, `*.json` (CRLF for `.bat/.cmd/.ps1`). `npm run eol:normalize` renormalizes. Husky hooks must stay executable.
- `next.config.mjs` sets a strict CSP and security headers on all routes; external scripts/connections need CSP updates there. `Permissions-Policy` allows `geolocation=(self)` for the parish finder; camera and microphone stay off.
- `AGENTS.md` is generated by `next dev` and gitignored; this file is the maintained guide.

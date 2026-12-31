# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Node 22.x is required (`engines: >=22 <23`). Use npm (`npm ci`).

```bash
cp .env.example .env.local   # first time; every variable is optional in development
npm run dev          # Next.js dev server on http://localhost:3000
npm run build        # production build (CI runs this too)
npm run lint         # eslint . (flat config in eslint.config.mjs)
npm run typecheck    # next typegen && tsc --noEmit, then the service worker (sw/tsconfig.json)
npm run format       # prettier --write .
npm run format:check # prettier --check . (CI and pre-push); .prettierignore keeps fixtures, data/bible and docs/owner-requests as they are
npm test             # vitest run --coverage (unit tests only: tests/unit/**/*.test.ts); fails if lib/** coverage drops below 80%
npm run test:unit    # the same without coverage (faster)
npx vitest run tests/unit/easter.test.ts      # single test file
npx vitest run -t "readings returns"          # single test by name
npm run test:e2e     # Playwright + axe; starts `npm run dev` itself (or reuses one); with CI=1 it runs `npm run start`, so build first
                     # (run `npx playwright install chromium` once before the first local run)
```

Environment (`.env.example`): `SITE_TIMEZONE` decides "today"; `CRON_SECRET` guards the daily prewarm (required in production); `RATE_LIMIT` limits `/api/*`; `UPSTASH_REDIS_REST_URL`/`_TOKEN` (or Vercel's `KV_REST_API_URL`/`_TOKEN`) give a shared cache; `ANTHROPIC_API_KEY` is unused: the Claude API is paid, and the site stays free of charge, so `features.sources.parishSchedules` and `features.sources.aiBlurbs` are off (`tests/unit/features.test.ts`) and parish Mass times and reading blurbs use their rule-based and Challoner fallbacks even with a key set; don't turn either on without the owner's decision; `SENTRY_DSN` turns on server error reports; `SITE_URL` sets absolute links; `OWNER_USERNAME` names the account that opens `/owner` and `/owner/analytics`. Never commit a real value.

CI (`.github/workflows/ci.yml`, on pull requests and pushes to `master`) runs: `npm ci` → `npm audit --omit=dev --audit-level=high` → lint → format check → typecheck → test → build → Playwright e2e + axe accessibility checks against the production build (`CRON_SECRET` set to a throwaway value). The build and the e2e tests run with a stand-in for Redis (`tests/e2e/redis.mjs`), as production has one: `tests/e2e/redis.spec.ts` checks that every main page loads with it. To run them locally with `CI=1`, start it (`node tests/e2e/redis.mjs`) and set `UPSTASH_REDIS_REST_URL=http://127.0.0.1:8079` and any `UPSTASH_REDIS_REST_TOKEN` for both the build and the tests. Set `OWNER_USERNAME=Keeper` too, or the owner's test is skipped. If `lib/utils/cache.ts` or `lib/store.ts` uses a new Redis command, add it to the stand-in. The Husky `pre-push` hook runs lint + format check + typecheck + test. Husky install is skipped in CI via `is-ci` in the `prepare` script.

## Rules that always apply

Each is explained in the file for its area (next section). They are repeated here because those files don't load when a script changes the data.

- **Copyright.** Never store or show USCCB reading text (citations and titles only, no psalm refrain), ICEL texts, a modern Bible translation (NABRE, NRSV, RSV-CE), the Catechism's own words, or the articles and write-ups of Universalis, Vatican News or the news feeds. Scripture is the Douay–Rheims. Everything else is public domain or our own words, and a Wikipedia excerpt keeps its attribution.
- **Free of charge.** No paid service, and nothing that needs a payment card, without the owner's decision. `features.sources.parishSchedules` and `features.sources.aiBlurbs` stay off.
- **Parish times** (`data/times/<diocese>.json`) are read by hand from the parish's own website, with the `source` page and `checked` date; its diocese's own official directory, dated within the last year, only where that site gives no times at all or refuses automated visits. Never from MassTimes.org or another directory, nor from a site that refuses automated visits.
- **Personal data** stays in `localStorage`; accounts are the one exception. Never log a username, an email, or a store or cache key. A new personal route must be one the service worker never stores (`sw/sw.ts`), and what is kept about a member is listed on the Privacy page.
- **Server only.** `lib/quiz/bank.ts` (it holds the answers), `lib/parishes/timesData.ts` (every church's times), `lib/store.ts`, `lib/accounts/{accounts,password,limit,http}.ts`, `lib/analytics/counts.ts` and `lib/board/{posts,view}.ts` never reach a client component. Nor does `romcal`: the CSP blocks it in the browser.
- **Outbound requests** go through `fetchWithTimeout`, and any to a parish's website through `safeFetch`, never to an address taken from the request.
- **What members write** is plain text: never render it as HTML or turn its links into links.
- **Colours** come from `lib/theme.ts` through the Tailwind names, never raw palette classes, and meet WCAG AA in light and dark.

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

**"Today" and the daily refresh.** Dates are calendar days in `SITE_TIMEZONE` (default `America/New_York`): use `todayInZone()` / `parseISODate()` / `parseCalendarDate()` from `lib/utils/date.ts`, never `new Date()` or `new Date('YYYY-MM-DD')` (the server runs in UTC). `vercel.json` runs `/api/cron/prewarm` at `10 5 * * *` UTC; it requires `Authorization: Bearer $CRON_SECRET` (`lib/cron.ts`; without a secret it is open only outside production), warms 7 days of caches and calls `revalidatePath` for the pages that show today: `/`, `/quiz` and this month's page (on the 1st, last month's too). Pages also `revalidate = 900`. On a path with parameters `revalidate` works only with `generateStaticParams` (the month and bulletin pages return `[]`, so each is built on its first visit and then cached). Only pages computed offline may have it: the Redis client's requests are `no-store`, so a page that reads the adapters or the cache would answer 500 in production and in CI, though not locally without Redis. The day and Sunday pages are therefore rendered on every visit. Route handlers that read the request set `Cache-Control` themselves (`/api/today`: 15 minutes at the CDN, `no-store` for 206 and 400).

**Pure utilities** in `lib/utils/` (`easter.ts`, `seasons.ts`, `rosary.ts`, `date.ts`, `calendar.ts`, `saints.ts`) hold the liturgical-calendar logic and are what most unit tests cover.

**Caching (`lib/utils/cache.ts`):** in-memory Map (past `MAX_MEMORY_KEYS`, a new key first sweeps out the expired ones), plus Upstash Redis lazily imported only when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` and `KV_REST_API_TOKEN`, the names Vercel's Upstash integration sets) are set. Without Redis each serverless instance has its own cache, so a new instance repeats searches and retries Overpass servers that are down. Pages/routes also use ISR (`revalidate = 900`).

**Env validation:** `instrumentation.ts` validates env with zod (`lib/config/env.ts`) when the server starts; an invalid value (e.g. a bad `SITE_TIMEZONE`) stops startup, and a missing `CRON_SECRET` in production logs a warning.

## Where the rest is

Each area has its own file in `.claude/rules/`. Claude Code loads it on opening a file it covers, but not when a script or a shell command such as `sed -i` changes one, so read it first in that case.

| File               | Covers                                                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `daily-content.md` | Liturgical calendar, saints, Mass readings, news, prayers, reminders, history, month view, sacred art, confession |
| `bible-latin.md`   | The Bible and Learn Latin                                                                                         |
| `quizzes.md`       | The question bank, the Daily Quiz, Learn, quizzes on one book                                                     |
| `parish-finder.md` | Church search, church details, reading parish websites safely, My Parish                                          |
| `parish-times.md`  | The Mass and confession times table, and how its times are gathered                                               |
| `accounts.md`      | Accounts, the owner's page and site statistics, quiz stats, contributions, the question board                     |
| `design.md`        | Colours, light and dark, type, shared classes, the day page's order, header and menu                              |
| `parish-tools.md`  | Parish embed, bulletin insert, Sunday prep, Advent and Lent plans                                                 |
| `site-pwa.md`      | Absolute links, the installable app, the service worker, sharing image, feed, Sentry                              |

When you change how an area works, update its file. Keep this one to what every session needs.

## Roadmap

Work is planned in `docs/ROADMAP.md`: one unit = one branch and one PR, ticked when it merges; a PR waits for the owner's word, except one that only adds church times (`.claude/rules/parish-times.md`); the owner's original requests are in `docs/owner-requests/`. Phases 1–15 are done, Phases 16–22 (Mass times for every parish in the US) are planned in `docs/us-parishes.md`, and "Not planned yet" lists what needs a decision first. Its ground rules apply to every change: no copyrighted text, free of charge, adapters never throw, CI green, and new cards checked against real data on the Vercel preview. So do those Phase 4 added: offline first, personal data only in `localStorage` (accounts are the one exception), and WCAG AA contrast. Content work (our own reading summaries, Gospel reflections and questions, saint write-ups, history) goes in as separate PRs outside the roadmap; their descriptions say what each covers.

## Repo conventions / gotchas

- Use `next.config.mjs` only; `next.config.ts` is gitignored to keep it from coming back.
- `proxy.ts` (Next 16's name for middleware) rate-limits `/api/*` per IP when `RATE_LIMIT` is set; in-memory only, so limits are per serverless instance.
- Never log a cache key (`lib/utils/cache.ts`): some hold a visitor's IP address.
- Route `params` are a `Promise` in Next 16 — `await params` in pages and `generateMetadata`.
- `next-env.d.ts` is generated and gitignored; `npm run typecheck` regenerates it via `next typegen`.
- npm 10 crashes resolving the dependency tree (`Cannot read properties of null (reading 'edgesOut')`); regenerate `package-lock.json` with `npx npm@11 install` if that happens. `npm ci` with npm 10 works fine.
- `@/*` resolves to the repo root (tsconfig paths + vitest alias).
- Vitest (`vitest.config.mts`) uses jsdom and `vitest.setup.ts`; coverage (`@vitest/coverage-v8`) is measured by `npm test`, so CI and the pre-push hook fail if `lib/**` as a whole drops below 80% statements, branches, functions or lines. Unit tests run with `fetch` stubbed to fail (`vitest.setup.ts`), so a test that needs a response must mock it. Playwright tests live in `tests/e2e/` and are excluded from Vitest.
- Line endings: `.gitattributes` forces LF for `*.sh`, `.husky/*`, `*.md`, `*.json` (CRLF for `.bat/.cmd/.ps1`). `npm run eol:normalize` renormalizes. Husky runs its hooks with `sh`, so they needn't be executable.
- `next.config.mjs` sets a strict CSP and security headers on all routes (`/embed/*` has its own, framable one); external scripts/connections need CSP updates there. `connect-src` allows only our own site and `upload.wikimedia.org`, whose images the service worker fetches itself; an image from another host needs adding there too. `Permissions-Policy` allows `geolocation=(self)` for the parish finder; camera and microphone stay off.
- `AGENTS.md` is generated by `next dev` and gitignored; this file is the maintained guide.

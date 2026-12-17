# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Node 22.x is required (`engines: >=22 <23`). Use npm (`npm ci`).

```bash
npm run dev          # Next.js dev server on http://localhost:3000
npm run build        # production build (CI runs this too)
npm run lint         # eslint . (flat config in eslint.config.mjs)
npm run typecheck    # next typegen && tsc --noEmit
npm test             # vitest run (unit tests only: tests/unit/**/*.test.ts)
npx vitest run tests/unit/easter.test.ts      # single test file
npx vitest run -t "readings returns"          # single test by name
npm run test:e2e     # Playwright; needs `npm run dev` running in another terminal (no webServer configured)
```

CI (`.github/workflows/ci.yml`, on pull requests and pushes to `master`) runs: `npm ci` → `npm audit --omit=dev --audit-level=high` → lint → typecheck → test → build. The Husky `pre-push` hook runs lint + typecheck + test. Husky install is skipped in CI via `is-ci` in the `prepare` script.

## Architecture

Next.js 16 (React 19) App Router app that assembles a daily bundle of Catholic content (liturgical day, Mass readings, saints, rosary, Liturgy of the Hours, history, quote, catechism, novenas). Shape of the bundle is `TodayBundle` in `lib/types.ts`.

**Adapters (`lib/adapters/*.ts`)** are the core pattern. Each exports `getByDate(date: Date)` (novenas: `getActive`) and follows the same flow:
1. Check cache via `cacheGet` with a key like `<source>:<YYYY-MM-DD>` (`toISODate` from `lib/utils/date.ts`).
2. If the source is enabled in `lib/config/features.ts` and configured in `lib/config/sources.ts`, fetch/build data; otherwise use a local fallback (`data/*.json`, or computed values like `simpleLiturgicalDay` in `lib/utils/seasons.ts`).
3. On any error, return a safe fallback object — adapters should never throw. Fallback/link-only results set `restricted: true`.
4. `cacheSet` with a per-adapter TTL.

**Content licensing rule:** copyrighted sources (USCCB readings, Universalis hours, etc.) must not be republished. Adapters return references + an outbound link + an original reflection, with `canDisplayFullText: false` / `restricted: true`. Preserve this when touching adapters; unit tests in `tests/unit/adapters.test.ts` assert it.

**Consumers of the adapters** each call all adapters in parallel independently (there is no shared aggregator function): `app/page.tsx` (today), `app/calendar/[yyyy]/[mm]/[dd]/page.tsx`, `app/api/today/route.ts` (JSON; returns 206 with partial data on failure), and `app/api/cron/prewarm/route.ts` (warms the next 7 days; intended for a Vercel cron at `5 0 * * *`). Adding a new content source means updating all of these plus `TodayBundle`.

**Pure utilities** in `lib/utils/` (`easter.ts`, `seasons.ts`, `rosary.ts`, `date.ts`) hold the liturgical-calendar logic and are what most unit tests cover.

**Caching (`lib/utils/cache.ts`):** in-memory Map, plus Upstash Redis lazily imported only when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set (`REDIS_URL` is not used by the cache despite what the README says). Pages/routes also use ISR (`revalidate = 900`).

**Things that look wired up but aren't:**
- `lib/config/env.ts` (zod env validation) is not imported anywhere.

## Repo conventions / gotchas

- Use `next.config.mjs` only — `next.config.ts` breaks the Next 14 build and is gitignored to prevent reintroduction.
- `proxy.ts` (Next 16's name for middleware) rate-limits `/api/*` per IP when `RATE_LIMIT` is set; in-memory only, so limits are per serverless instance.
- Route `params` are a `Promise` in Next 16 — `await params` in pages and `generateMetadata`.
- `next-env.d.ts` is generated and gitignored; `npm run typecheck` regenerates it via `next typegen`.
- npm 10 crashes resolving the dependency tree (`Cannot read properties of null (reading 'edgesOut')`); regenerate `package-lock.json` with `npx npm@11 install` if that happens. `npm ci` with npm 10 works fine.
- `@/*` resolves to the repo root (tsconfig paths + vitest alias).
- Vitest (`vitest.config.mts`) uses jsdom and `vitest.setup.ts`; coverage thresholds (80%) apply to `lib/**`. Playwright tests live in `tests/e2e/` and are excluded from Vitest.
- Line endings: `.gitattributes` forces LF for `*.sh`, `.husky/*`, `*.md`, `*.json` (CRLF for `.bat/.cmd/.ps1`). `npm run eol:normalize` renormalizes. Husky hooks must stay executable.
- `next.config.mjs` sets a strict CSP and security headers on all routes; external scripts/connections need CSP updates there.

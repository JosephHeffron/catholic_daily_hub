# Catholic Daily Hub

A production-ready Next.js 16 (App Router) + TypeScript + Tailwind web app that aggregates daily Catholic content with graceful fallbacks.

Planned work is tracked in [docs/ROADMAP.md](docs/ROADMAP.md).

## Getting Started

Prereqs: Node 22.x, npm (pnpm optional)

1. Install dependencies

   npm ci

2. Copy env and adjust as needed

   cp .env.example .env.local

3. Run the dev server

   npm run dev

4. Open http://localhost:3000

## Environment Variables

Copy .env.example to .env.local and set values for your environment:

- SITE_TIMEZONE=       # IANA zone that decides what "today" is (default America/New_York)
- CRON_SECRET=         # required in production for the daily refresh (see below)
- RATE_LIMIT=          # e.g., "100/m" to enable per-IP rate limiting on /api/* (optional)
- UPSTASH_REDIS_REST_URL= / UPSTASH_REDIS_REST_TOKEN=  # optional; shared cache across instances
- SOURCE_READINGS_BASE_URL=https://bible.usccb.org
- SOURCE_HOURS_BASE_URL=https://universalis.com
- SITE_URL=            # absolute links in metadata, sitemap and RSS (default https://catholicdailyhub.vercel.app)
- SENTRY_DSN=          # optional; when set, server errors are reported to Sentry (no visitor data)
- ANTHROPIC_API_KEY=   # optional; /parishes reads Mass times, and the readings card writes its blurbs, with Claude (without it: pattern matching for times, Challoner’s chapter summaries for blurbs)

## Deploy to Vercel

- Push this repo to GitHub and import into Vercel.
- Set Environment Variables from .env.example as needed.
- Build Command: npm ci && npm run build
- Output: .next

### Parish finder (/parishes)

The parish directory comes from OpenStreetMap and needs no setup. To show Mass and confession times, add `ANTHROPIC_API_KEY` (Production and Preview) in Vercel → Project Settings → Environment Variables; the key is optional. Without it, times are picked out of parish pages by simple pattern matching, which is less accurate, and the page says so. Each parish is read at most once a week and new readings are capped at 200 an hour, so the cost stays at a fraction of a cent per parish per week. Set the Upstash variables too, so that cache and cap are shared by all serverless instances.

### Daily refresh (Vercel Cron)

`vercel.json` schedules `GET /api/cron/prewarm` at `10 5 * * *` (05:10 UTC, just after midnight in New York; 01:10 during daylight saving time). It warms the caches for the next 7 days and regenerates the home page, so the site shows the new day without a redeploy. Pages also revalidate every 15 minutes as a fallback.

One-time setup:
1. Generate a secret: `openssl rand -hex 32`
2. In Vercel → Project Settings → Environment Variables, add `CRON_SECRET` (Production) with that value.
3. Redeploy. Vercel Cron sends it as `Authorization: Bearer <CRON_SECRET>`; requests without it get 401.

If you change `SITE_TIMEZONE`, change the cron hour in `vercel.json` to match (cron times are UTC).

## Licensing & Sources

- This application does not republish restricted content. When sources are restricted, we display references and link to the source, along with our original reflections.
- See `lib/config/sources.ts` and `lib/config/features.ts` for source toggles and feature flags.

## Tech Highlights

- Next.js 16 App Router + React 19, server components and route handlers
- Tailwind CSS + simple UI primitives compatible with shadcn patterns
- ISR and fetch cache with revalidate headers
- Adapters with graceful fallbacks and `restricted` flags
- Installable PWA: manifest, icons, and a Serwist service worker with an offline page
- Daily OpenGraph sharing image and an RSS feed at /feed.xml
- Vitest + React Testing Library, Playwright end-to-end tests and axe accessibility checks
- GitHub Actions CI (audit, lint, type-check, unit tests, build, e2e + accessibility) and weekly Dependabot updates

## Run Tests

- Unit/Component: npm test
- E2E and accessibility: `npm run test:e2e` (starts the dev server itself; run `npx playwright install chromium` once)

## Notes on Geo & Notifications

- Location features display external finder links only unless an API is integrated.
- Notifications for Angelus are local client reminders only when supported by the browser/PWA.


## CI & Tooling Notes

- shadcn-ui init is a local-only step and is not run automatically in CI. To scaffold components locally, run:

  npx shadcn-ui@latest init

- Husky is skipped in CI via a guard in the prepare script. Locally, hooks work as usual. To hard-skip Husky in CI environments (e.g., Vercel), set `HUSKY=0` in the project Environment Variables.
- Vercel build troubleshooting: if you encounter install/build failures, Clear Build Cache and Redeploy from the Vercel UI.


## Contributing: Line Endings & Husky

- Husky hooks and shell scripts use LF line endings and must be executable on Unix.
- This repo includes .gitattributes to enforce:
  - LF for `*.sh`, `.husky/*`, `*.md`, and `*.json`
  - CRLF for Windows scripts (`*.bat`, `*.cmd`, `*.ps1`)
  - `text=auto` for everything else
- Editors are guided by `.editorconfig` to match these rules.

If you see line-ending warnings or churn after pulling, run:

```
git add --renormalize .
git commit -m "chore: renormalize line endings"
# Or run the helper script:
npm run eol:normalize
```

Recommended repo-scoped Git settings:

```
git config core.autocrlf input
git config core.eol lf
git config core.safecrlf warn
```

Ensure hooks are executable (if needed):

```
git update-index --chmod=+x .husky/pre-push
```

Windows users: Prefer editing via WSL or ensure your editor respects `.editorconfig`. Even with global `core.autocrlf=true`, `.gitattributes` forces LF for hooks.

---
paths:
  - 'sw/**'
  - 'app/serwist/**'
  - 'app/{manifest,robots,sitemap}.ts'
  - 'app/{opengraph,twitter}-image.tsx'
  - 'app/{apple-icon.png,icon.svg}'
  - 'app/feed.xml/**'
  - 'app/{install,offline}/**'
  - 'lib/config/**'
  - 'lib/utils/feed.ts'
  - 'public/icons/**'
  - 'components/InstallButton.tsx'
  - 'instrumentation.ts'
  - 'next.config.mjs'
  - 'tests/unit/feed.test.ts'
  - 'tests/e2e/{production,pwa}.spec.ts'
---

# Site, PWA, sharing and feed

**Site, PWA, sharing and feed.** Absolute URLs come from `siteUrl()` (`lib/config/site.ts`: `SITE_URL`, default `https://catholicdailyhub.vercel.app`), used by `metadataBase`, `app/sitemap.ts`, `app/robots.ts` and the feed. The manifest is `app/manifest.ts`, with icons in `public/icons/` (drawn from `public/icons/icon.svg`; `app/icon.svg` and `app/apple-icon.png` are the favicons). The service worker is `sw/sw.ts` (Serwist, network-first pages, `/offline` as the fallback). `app/serwist/[path]/route.ts` bundles it with esbuild and serves it at `/serwist/sw.js`. Only production registers it (`SerwistProvider` in `app/layout.tsx`), so test offline behaviour with `npm run build && npm run start`. `app/opengraph-image.tsx` draws today's celebration in its colour with `next/og`. `/feed.xml` (`features.ui.rssExport`, `lib/utils/feed.ts`) lists the last 7 days. It is built offline from the calendar and our own data, with only a link to the readings. Outside `getTodayBundle`, use the offline helpers (`liturgicalDayOffline`, `pickForDate`, `historyForDate`), not the adapters. `/install` explains adding the site to the home screen on iOS and Android, and `InstallButton` offers the browser's own install prompt where there is one (`beforeinstallprompt`); the footer links to it. Sentry (`instrumentation.ts`) loads only when `SENTRY_DSN` is set, reports server errors only, and collects nothing about visitors.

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

- [x] **Unit 11 — Reliability review.** (M)
  - Check every card against the live site and its sources.
  - **Readings:** USCCB's bot check blocks most requests from Vercel, so the card showed only the link. Retry the bot check, then fall back to a saved table of citations (`data/readings.json`, built by `scripts/harvest-readings.mjs`).
    - **Where the table stops:** it covers **2026-12-01 to 2027-05-03**. **Later:** extend it before May 2027 with `NODE_USE_ENV_PROXY=1 node scripts/harvest-readings.mjs 2027-05-04 2028-01-31` (USCCB publishes about a year ahead; the run takes a few hours because of the bot check). After 2027-05-03, until it is extended, a blocked day shows the link only.
  - **Parish search:** Overpass never answers from Vercel, so each new search waited about 24 s for the backup. Skip a failed server for 10 minutes.
  - **Rosary:** the Joyful mysteries every day of the Christmas Octave.
  - **Saint card:** major feasts (Epiphany, Corpus Christi, All Saints…) got no summary, because their plain names are Wikipedia disambiguation pages. Map them to the feast's article.

## Phase 4 — Look and everyday use

Ground rules from Phase 1 still apply: no copyrighted text, adapters never throw, CI green,
new cards checked against real data on the Vercel preview. Also:
- **Offline first:** prefer data we already compute (romcal, holy days, saved parish) over new fetches.
- **Privacy:** anything personal (saved parish, hidden cards, reminders) stays in the browser (`localStorage`); nothing about visitors is stored on the server.
- **Accessibility:** every new colour pair passes WCAG AA contrast, and axe stays clean in CI.

- [x] **Unit 12 — Liturgical look: colour theme, hero card, typography.** (M)
  - **Colour theme:** CSS variables set from the day's liturgical colour (violet, rose, white, red, green, black), with rose on Gaudete and Laetare Sundays. Applied to the header band, links and card accents. Each colour pair passes contrast checks.
  - **Hero card:** at the top of Today, the celebration in large type, the season and week, the rank, the colour band and the date. Readings and saint follow, then the other cards.
  - **Typography:** a serif for headings, prayers and the rosary (e.g. EB Garamond or Cormorant), served with `next/font` so the CSP needs no change. Keep a sans for the rest, with more line height for prayer text.
  - **Dark mode:** follows `prefers-color-scheme`, and the liturgical colours have dark variants.
  - **Done when:** the home page, calendar pages, widgets and OG image share the theme, and axe passes in light and dark mode.

- [x] **Unit 13 — My parish on the home page.** (M)
  - A client card on Today shows the parish saved on `/parishes`: name, next Mass and next confession worked out from its saved schedule, and the next holy day with its times if known.
  - It reads `GET /api/parishes/[id]` (cached 7 days). With no saved parish, a short "Find your parish" prompt links to `/parishes`.
  - It shows the "may be wrong" notice for `method: 'rules'`, and the link to the parish website.
  - **Done when:** the e2e test mocks a saved parish and checks "Next Mass" against a fixed clock.

- [x] **Unit 14 — Reminders for Mass and holy days.** (S)
  - Opt-in browser notifications, built on the Angelus notification code: a reminder the evening before a holy day of obligation, and an optional one an hour before the saved parish's Sunday Mass.
  - They work only while the site or PWA is open, like the Angelus; true background push is out of scope.
  - Settings live in `localStorage`.

- [x] **Unit 15 — Calendar month view and fasting days.** (M)
  - `/calendar/[yyyy]/[mm]`: a month grid coloured by liturgical colour, with solemnities, feasts, holy days of obligation and the season marked. Each day links to the existing day page.
  - **Fasting and abstinence (US rules):** Ash Wednesday and Good Friday (fast and abstinence), and the Fridays of Lent (abstinence). Shown on the grid and as a notice on Today.
  - Computed offline from romcal and `holyDays.ts`. Add the month pages to the sitemap.

- [x] **Unit 16 — Rosary step-through.** (S)
  - An optional "Pray the Rosary" mode: one mystery at a time, with our meditation, the scripture reference, the fruit, and a decade bead counter that works with touch and keyboard.
  - It uses our own meditations and public-domain prayers (Our Father, Hail Mary, Glory Be, Fatima Prayer, Hail Holy Queen).

- [x] **Unit 17 — Pray with today's Gospel.** (S)
  - The readings card gets a short guided flow: the Gospel reference with a link to USCCB, our reflection, and one question to think about (our own writing, chosen by season like the reflections).
  - Never the Gospel text itself.

- [x] **Unit 18 — Customise the page.** (S)
  - Hide or show cards (quote, catechism, history, news, widgets), saved in `localStorage`, with a "Reset layout" button.
  - The order stays fixed for now.

- [x] **Unit 19 — Daily sacred art.** (M)
  - One public-domain or CC-licensed painting per major feast and season, from Wikimedia Commons, chosen by hand in `data/art.json`: file URL, artist, title, licence and link.
  - Credit is shown under the image, and `images.remotePatterns` allows only `upload.wikimedia.org`.
  - The fallback is a season image, or no image.

- [x] **Unit 20 — Confession guide and saint index.** (M)
  - `/confession`: our own examination of conscience (by the Ten Commandments) and a step-by-step guide to the rite, linked from parish confession times.
  - `/saints`: a searchable index of the year's saints and feasts from romcal, each linking to its date page (Wikipedia summary and Vatican News link as today).

## Phase 5 — Learning

Requested by the owner on 2026-12-18 (`docs/owner-requests/2026-12-18.md`). The Phase 4 rules still apply.

- [x] **Unit 21 — Learn Latin.** (M)
  - `/latin`: Catholic prayers, Mass parts, Marian antiphons and hymns in Latin with the English beside each verse, searchable, linked from the main menu.
  - Each text has its own static page, with a switch to hide the English and reveal it verse by verse. Nothing is stored.
  - The Latin is public domain; the English is a traditional public-domain translation or our own literal one, never ICEL. *Puer natus in Bethlehem* uses the English the owner supplied.
- [x] **Unit 22 — More Latin prayers and songs.** (M)
  - 37 more texts, 63 in all: Eucharistic and seasonal hymns (Adoro te, Stabat Mater, Victimae paschali, Te Deum…), Christmas carols in their own group (Gaudete, In dulci jubilo…), more everyday prayers (Memorare, St Michael, the Divine Praises, the Magnificat…), and more of the Mass and chant (Asperges, the Mass dialogues, In paradisum…).
  - Same rules as Unit 21; the ICEL guard test covers the new Mass parts.
- [x] **Unit 23 — The Bible.** (L)
  - `/bible`: all 73 books of the Douay–Rheims (Challoner, public domain), then each book's chapters, then a chapter reader with previous/next across books.
  - Static pages from `data/bible/`, built once by `scripts/build-bible.mjs`. No copyrighted translation.
  - The readings card links each citation to its chapter (Psalms in the Douay numbering). "Continue reading" is kept in `localStorage` only.

- [x] **Unit 24 — Daily Quiz.** (L)
  - A shared bank of 320 questions of our own (`data/quiz.json`): eight categories × five levels, each with an explanation and a source (Scripture in the Douay–Rheims, the Catechism by paragraph number, councils, documents). Only Church-approved miracles, and tradition is marked as tradition.
  - `/quiz`: the same five questions for everyone each day (midnight Eastern), easy to very difficult, from five different categories, with no repeat for at least 64 days (128 since the bank grew to 650 questions). Answers are checked on the server.
  - One attempt a day, kept in `localStorage`. The result card can be shared with the native share sheet (iMessage on iPhone) or copied.
- [x] **Unit 25 — Learn.** (M)
  - `/learn`: choose categories, length (5–20) and difficulty (Easy, Medium, Hard or Mixed). Random questions from the same bank, explanations after each, a summary, and "try again".

## Not planned yet

- **Prayer intentions** (`features.ui.prayerIntentions`). Collecting submissions needs storage and moderation, so it needs an architecture decision first.
- **Weekly email digest.** Needs an email provider and subscriber storage, so an architecture decision first.
- **Times submitted by visitors or parishes.** Needs storage and moderation.

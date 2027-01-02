# Roadmap

Each unit is one branch and one PR. Tick a unit when its PR merges. The reasons behind each unit, and the owner's request word for word, are in [`docs/owner-requests/2026-12-17.md`](owner-requests/2026-12-17.md).

**Ground rules for every unit**

- **Copyright:** show references, headlines, links and our own writing only. Never republish copyrighted verse text, bios or articles. Open-licence summaries (such as Wikipedia, CC BY-SA) must show attribution and a link.
- **Fallbacks:** adapters never throw. If a source is down, the card shows a fallback with `restricted: true` and the site still renders.
- **Free of charge:** no paid service, and nothing that needs a payment card, without the owner's decision. The site runs within the free plans of Vercel and Upstash, so new work also has to be light on them.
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
    - **Where the table stops:** it covers **2026-12-01 to 2028-01-08** (extended on 2026-12-18). **Later:** extend it before January 2028 with `NODE_USE_ENV_PROXY=1 node scripts/harvest-readings.mjs 2028-01-09 2028-12-31` (USCCB publishes about a year ahead; it reads about three days a minute and stops after a week of unpublished days). After 2028-01-08, until it is extended, a blocked day shows the link only.
  - **Parish search:** Overpass never answers from Vercel, so each new search waited about 24 s for the backup. Skip a failed server for 10 minutes.
  - **Rosary:** the Joyful mysteries every day of the Christmas Octave.
  - **Saint card:** major feasts (Epiphany, Corpus Christi, All Saints…) got no summary, because their plain names are Wikipedia disambiguation pages. Map them to the feast's article.

## Phase 4 — Look and everyday use

Ground rules from Phase 1 still apply: no copyrighted text, adapters never throw, CI green,
new cards checked against real data on the Vercel preview. Also:

- **Offline first:** prefer data we already compute (romcal, holy days, saved parish) over new fetches.
- **Privacy:** anything personal (saved parish, hidden cards, reminders) stays in the browser (`localStorage`); nothing about visitors is stored on the server. Since Phase 13, what a member gives with an account is the one exception.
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
  - The Latin is public domain; the English is a traditional public-domain translation or our own literal one, never ICEL. _Puer natus in Bethlehem_ uses the English the owner supplied.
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

## Phase 6 — The Bible book by book

Requested by the owner on 2026-12-18 (`docs/owner-requests/2026-12-18.md`). The Phase 4 and 5 rules still apply.

- [x] **Unit 26 — A quiz on one book.** (M)
  - A question belongs to the book its `link` points into (`/bible/<book>/<chapter>`), whatever its category. A book gets a quiz of its own once it has 20 questions (`quizBooks`, `BOOK_QUIZ_MIN`).
  - Learn: choose "One book of the Bible" instead of categories; `/learn?book=<slug>` preselects it. Each ready book's page links to its quiz.

**Units 27–99: one book each**, in the Douay–Rheims order. Each unit adds at least 20 questions of our own on that book (ids `bible-<book>-<slug>`), at least 3 at each level and usually 4, every one linked to its chapter and checked against the Douay–Rheims text, and adds the book to `BOOK_QUIZZES_DONE` in `tests/unit/quiz.test.ts`. The same content rules as Unit 24: Scripture only in the Douay–Rheims, our own wording, no near-duplicates, the correct answers spread over A–D.

- [x] **Unit 27 — Genesis.** (S) `/bible/genesis`
- [x] **Unit 28 — Exodus.** (S) `/bible/exodus`
- [x] **Unit 29 — Leviticus.** (S) `/bible/leviticus`
- [x] **Unit 30 — Numbers.** (S) `/bible/numbers`
- [x] **Unit 31 — Deuteronomy.** (S) `/bible/deuteronomy`
- [x] **Unit 32 — Joshua (Josue).** (S) `/bible/joshua`
- [x] **Unit 33 — Judges.** (S) `/bible/judges`
- [x] **Unit 34 — Ruth.** (S) `/bible/ruth`
- [x] **Unit 35 — 1 Samuel (1 Kings).** (S) `/bible/1-samuel`
- [x] **Unit 36 — 2 Samuel (2 Kings).** (S) `/bible/2-samuel`
- [x] **Unit 37 — 1 Kings (3 Kings).** (S) `/bible/1-kings`
- [x] **Unit 38 — 2 Kings (4 Kings).** (S) `/bible/2-kings`
- [x] **Unit 39 — 1 Chronicles (1 Paralipomenon).** (S) `/bible/1-chronicles`
- [x] **Unit 40 — 2 Chronicles (2 Paralipomenon).** (S) `/bible/2-chronicles`
- [x] **Unit 41 — Ezra (1 Esdras).** (S) `/bible/ezra`
- [x] **Unit 42 — Nehemiah (2 Esdras).** (S) `/bible/nehemiah`
- [x] **Unit 43 — Tobit (Tobias).** (S) `/bible/tobit`
- [x] **Unit 44 — Judith.** (S) `/bible/judith`
- [x] **Unit 45 — Esther.** (S) `/bible/esther`
- [x] **Unit 46 — Job.** (S) `/bible/job`
- [x] **Unit 47 — Psalms.** (S) `/bible/psalms`
- [x] **Unit 48 — Proverbs.** (S) `/bible/proverbs`
- [x] **Unit 49 — Ecclesiastes.** (S) `/bible/ecclesiastes`
- [x] **Unit 50 — Song of Songs (Canticle of Canticles).** (S) `/bible/song-of-songs`
- [x] **Unit 51 — Wisdom.** (S) `/bible/wisdom`
- [x] **Unit 52 — Sirach (Ecclesiasticus).** (S) `/bible/sirach`
- [x] **Unit 53 — Isaiah (Isaias).** (S) `/bible/isaiah`
- [x] **Unit 54 — Jeremiah (Jeremias).** (S) `/bible/jeremiah`
- [x] **Unit 55 — Lamentations.** (S) `/bible/lamentations`
- [x] **Unit 56 — Baruch.** (S) `/bible/baruch`
- [x] **Unit 57 — Ezekiel (Ezechiel).** (S) `/bible/ezekiel`
- [x] **Unit 58 — Daniel.** (S) `/bible/daniel`
- [x] **Unit 59 — Hosea (Osee).** (S) `/bible/hosea`
- [x] **Unit 60 — Joel.** (S) `/bible/joel`
- [x] **Unit 61 — Amos.** (S) `/bible/amos`
- [x] **Unit 62 — Obadiah (Abdias).** (S) `/bible/obadiah`
- [x] **Unit 63 — Jonah (Jonas).** (S) `/bible/jonah`
- [x] **Unit 64 — Micah (Micheas).** (S) `/bible/micah`
- [x] **Unit 65 — Nahum.** (S) `/bible/nahum`
- [x] **Unit 66 — Habakkuk (Habacuc).** (S) `/bible/habakkuk`
- [x] **Unit 67 — Zephaniah (Sophonias).** (S) `/bible/zephaniah`
- [x] **Unit 68 — Haggai (Aggeus).** (S) `/bible/haggai`
- [x] **Unit 69 — Zechariah (Zacharias).** (S) `/bible/zechariah`
- [x] **Unit 70 — Malachi (Malachias).** (S) `/bible/malachi`
- [x] **Unit 71 — 1 Maccabees (1 Machabees).** (S) `/bible/1-maccabees`
- [x] **Unit 72 — 2 Maccabees (2 Machabees).** (S) `/bible/2-maccabees`
- [x] **Unit 73 — Matthew.** (S) `/bible/matthew`
- [x] **Unit 74 — Mark.** (S) `/bible/mark`
- [x] **Unit 75 — Luke.** (S) `/bible/luke`
- [x] **Unit 76 — John.** (S) `/bible/john`
- [x] **Unit 77 — Acts.** (S) `/bible/acts`
- [x] **Unit 78 — Romans.** (S) `/bible/romans`
- [x] **Unit 79 — 1 Corinthians.** (S) `/bible/1-corinthians`
- [x] **Unit 80 — 2 Corinthians.** (S) `/bible/2-corinthians`
- [x] **Unit 81 — Galatians.** (S) `/bible/galatians`
- [x] **Unit 82 — Ephesians.** (S) `/bible/ephesians`
- [x] **Unit 83 — Philippians.** (S) `/bible/philippians`
- [x] **Unit 84 — Colossians.** (S) `/bible/colossians`
- [x] **Unit 85 — 1 Thessalonians.** (S) `/bible/1-thessalonians`
- [x] **Unit 86 — 2 Thessalonians.** (S) `/bible/2-thessalonians`
- [x] **Unit 87 — 1 Timothy.** (S) `/bible/1-timothy`
- [x] **Unit 88 — 2 Timothy.** (S) `/bible/2-timothy`
- [x] **Unit 89 — Titus.** (S) `/bible/titus`
- [x] **Unit 90 — Philemon.** (S) `/bible/philemon`
- [x] **Unit 91 — Hebrews.** (S) `/bible/hebrews`
- [x] **Unit 92 — James.** (S) `/bible/james`
- [x] **Unit 93 — 1 Peter.** (S) `/bible/1-peter`
- [x] **Unit 94 — 2 Peter.** (S) `/bible/2-peter`
- [x] **Unit 95 — 1 John.** (S) `/bible/1-john`
- [x] **Unit 96 — 2 John.** (S) `/bible/2-john`
- [x] **Unit 97 — 3 John.** (S) `/bible/3-john`
- [x] **Unit 98 — Jude.** (S) `/bible/jude`
- [x] **Unit 99 — Revelation (Apocalypse).** (S) `/bible/revelation`

## Phase 7 — Parishes and families

Requested by the owner on 2026-12-18 (`docs/owner-requests/2026-12-18.md`). The Phase 4 rules still apply: offline first, personal data only in `localStorage`, WCAG AA contrast (axe on every new page). No copyrighted text: the readings are citations and links only.

- [x] **Unit 100 — The Phase 7 roadmap.** (S) This section and the owner's request.
- [x] **Unit 101 — Parish embed.** (M)
  - `/embed/today` is a small page with no nav or app JS: today's celebration, the saint, the Gospel citation (linked to USCCB), our Gospel question and a link to the daily quiz. `?tiles=` picks the parts and `?theme=` the scheme.
  - Only `/embed/*` may be framed (`frame-ancestors *`); every other page keeps `'none'` and `X-Frame-Options: DENY`.
  - `/embed` shows parish staff a preview and the `<iframe>` snippet to copy. The About page and the footer link to it.
- [x] **Unit 102 — Bulletin insert.** (M)
  - `/bulletin/[yyyy]/[mm]/[dd]` (`/bulletin` goes to the coming Sunday) is a printable page: the Sunday's celebration, the readings' citations, the week's feasts, fasting and holy days, our Gospel question, the Gospel book's quiz, and a QR code to the site.
  - Free to reproduce in a parish bulletin.
- [x] **Unit 103 — Sunday prep for families.** (M)
  - `/sunday/[yyyy]/[mm]/[dd]` (`/sunday` goes to the coming Sunday): the readings' links and blurbs, our reflection, a question for adults, a question for children and a family activity of our own by season, and the Gospel book's quiz.
- [x] **Unit 104 — Seasonal plans and the Advent plan.** (M)
  - `/plans` and `/plans/[id]`: each day of the season has a prayer, a Bible chapter, a line of our own and a quiz link. A day is ticked off in `localStorage`, and Today links to the day during the season.
- [x] **Unit 105 — The Lent plan.** (S) Ash Wednesday to Holy Saturday, with the fasting days marked.

## Phase 8 — Fast and free

Requested by the owner on 2026-12-23 (`docs/owner-requests/2026-12-23.md`).

- [x] **Unit 106 — The Phase 8 roadmap.** (S) This section, the free-of-charge rule and the owner's request.
- [x] **Unit 107 — No paid Claude API.** (S)
  - `parishSchedules` and `aiBlurbs` are off in `lib/config/features.ts`, even with a key set. Mass times come from the pattern rules, and readings without our own summary use Challoner's.
- [x] **Unit 108 — Fast first visits.** (S)
  - The readings adapter uses the saved citations first and asks USCCB, once, only for dates outside the table. Before, a first visit to a date waited about 3 seconds for USCCB's bot check.

## Phase 9 — Visitors' corrections

Approved by the owner on 2026-12-23 (`docs/owner-requests/2026-12-23.md`).

- [x] **Unit 109 — Correct this church.** (S)
  - Each card in Find a Parish links to the church's own OpenStreetMap page, where anyone can correct its details or website. It is only a link: nothing is sent or stored.

## Phase 10 — A shorter Today, and a picture a day

Requested by the owner on 2026-12-23 (`docs/owner-requests/2026-12-23.md`).

- [x] **Unit 110 — A shorter Today page.** (M)
  - Nine links to the main pages sit in the dark section at the top, and the large Explore tiles are gone. The Gospel prayer steps, the Rosary mysteries and all but three headlines fold. On a phone the page went from 12.8 screens to about 8.5.
- [x] **Unit 111 — A different picture each day.** (M)
  - 64 more public-domain pictures from Wikimedia Commons, 95 in all: a list for each season, a different one each day. Major feasts keep their own.

## Phase 11 — Mass and confession times

Requested by the owner on 2026-12-24 (`docs/owner-requests/2026-12-24.md`): the Archdiocese of Cincinnati's Mass and confession times in a table, a row for each time and a column for each day.

- [x] **Unit 112 — The cathedral's website.** (S)
  - OpenStreetMap lists an address that is no longer the cathedral's. Our checked list can now replace a wrong website, not only a missing one.
- [x] **Unit 113 — The times page, with the South region.** (L)
  - `/parishes/times`, from our own saved table: 27 of the region's 46 churches have times, each from the parish's own website with the page and the date checked. The other 19 are listed with a link, because their websites refuse automated visits.
- [x] **Unit 114 — Central and Southeast regions.** (M)
  - 28 of their 43 churches have times: 10 of 19 in Central and 18 of 24 in Southeast. The other 15 are listed with a link. The region filter now shows, starting on the South.
- [x] **Unit 115 — Southwest region.** (M)
  - 9 of its 26 churches have times. Of the other 17, 14 have websites that refuse automated visits, and 3 have no weekly schedule on a site of their own.
- [x] **Unit 116 — Northeast region.** (M)
  - 39 of its 43 churches have times, most from websites that several parishes share. Of the other 4, 2 have websites that refuse automated visits, and 2 have no working website. The three Champaign County churches whose Masses are held at St. Mary, Urbana, are left out, with a note there.
- [x] **Unit 117 — Northwest region.** (M)
  - 36 of its 44 churches have times. Of the other 8, 6 have websites that refuse automated visits, and 2 share a website whose security certificate has expired. Immaculate Conception, Bradford, is left out: its family's schedule gives it no Masses. This completes the archdiocese: 139 of 202 churches have times.

## Phase 12 — Times for the surrounding areas

Requested by the owner on 2026-12-24 (`docs/owner-requests/2026-12-24-surrounding-areas.md`): the same table for the cities and areas around the archdiocese, on the same page, with the regions grouped by diocese.

- [x] **Unit 118 — Northern Kentucky.** (M)
  - The Diocese of Covington: all 55 churches have times, and the region filter is grouped by diocese. 33 are read from the parish's own website. The other 22 have websites that can't be read or give no schedule, or none of their own, so their times come from the diocese's 2027 directory and the page says so.
- [x] **Unit 119 — Southeast Indiana.** (M)
  - The Batesville Deanery of the Archdiocese of Indianapolis (Batesville, Lawrenceburg, Aurora, Brookville, Greensburg, Shelbyville and nearby towns): 24 churches, 19 with Mass times, all read from the parishes' own websites and bulletins. The other five parishes' websites refuse automated visits, and so does the archdiocese's, so its directory isn't used.
- [x] **Unit 120 — Columbus and its suburbs.** (L)
  - Deaneries 6 to 10 of the Diocese of Columbus, with the suburban parishes of deaneries 1 and 5 (Delaware, Marysville, Johnstown, New Albany and others): 53 churches, 33 with Mass times and 28 with confession times, all read from the parishes' own websites. Of the other 20, 17 have websites that refuse automated visits, 1 has a website that doesn't answer, and 2 have no working website. The diocese publishes no weekly times (its parish finder sends visitors to each parish's website), so nothing fills those gaps.
- [x] **Unit 121 — The rest of the Diocese of Columbus.** (L)
  - The other churches of deaneries 1 to 5, in three regions (north, east and south of Columbus): 41 churches, 21 with Mass and confession times, all read from the parishes' own websites and bulletins. The other 20 have websites that refuse automated visits. St. Vincent de Paul in Mount Vernon is closed for restoration after a fire, so its page says where Mass is until it reopens; read it again when it does.

## Phase 13 — Accounts, contributions, questions and quiz stats

Requested by the owner on 2026-12-24 (`docs/owner-requests/2026-12-24-accounts.md`). Everything stays free: accounts use the free Upstash database the site already has, with no new service or package, and every page still works without an account. Only the username is public.

- [x] **Unit 122 — Accounts and the owner page.** (L)
  - `/account`: create an account (username, email, password, 13 or older), sign in, change the password, delete the account. "Forgot password?" flags the account. `/owner`, for the account named in `OWNER_USERNAME` only: password requests, each with a temporary password and an email ready to send, and members, who can be blocked. Privacy and Terms say what is kept.
- [x] **Unit 123 — Quiz stats.** (M)
  - On `/account`: what a member excels in and what to keep practicing, by subject, difficulty and book of the Bible, and their Daily Quiz scores for the last 30 days. Each subject links to a practice quiz on it. The Daily Quiz and Learn count from the day someone signs in; without an account they work as before.
- [x] **Unit 124 — The contribution page.** (L)
  - `/contribute`: Mass and confession times for a church in the table or a missing one, and corrections to any page. Times go live once the owner approves them, marked as sent in by a visitor; the owner can take them down again. At each re-reading they move into the main data file. Corrections reach the owner as a note.
- [x] **Unit 125 — The question board.** (L)
  - `/questions`: questions, longer posts and replies, in plain text. Everyone can read them; members write, delete their own and report others'. What a new member writes waits until the owner approves their first one. The owner can hide anything, and blocking a member hides everything they wrote. Someone who deletes their account leaves what others can see, marked "Deleted member".
- [x] **Unit 140 — Site statistics for the owner.** (M) Requested on 2026-12-31 (`docs/owner-requests/2026-12-31.md`).
  - `/owner/analytics`, for the account named in `OWNER_USERNAME` only: visits and pages opened, by day or week; the most opened pages, where visits came from and screen sizes; accounts, new accounts, sign-ins and saved quizzes; parish searches and where they were, the most opened churches, and how many churches have times in each state and diocese. Counted on our own server as daily totals, kept for about six months, with no cookie and nothing about who was counted. Free, with no outside service.

## Phase 14 — Times across the country

Requested by the owner on 2026-12-30 (`docs/owner-requests/2026-12-30.md`): Mass and confession times for every Catholic church in the US, read by hand, one area at a time. The rest of Ohio comes first; then the owner decides how to go on.

- [x] **Unit 126 — Our times in the parish finder.** (M)
  - For a church in the times table, Find a Parish, My Parish and the Mass reminder show the times read by hand, with where and when they were read, instead of the automatic ones.
- [x] **Unit 127 — Diocese of Toledo.** (L)
  - 131 more churches, in four regions: Toledo, West of Toledo, Lima and Findlay, and Sandusky and Mansfield. 99 have times; the others refuse automated reading or have no working website, and are listed with a link.
- [x] **Unit 128 — Diocese of Cleveland: Cuyahoga County.** (L)
  - 98 more churches, in four regions: Cleveland, and its eastern, western and southern suburbs. 73 have Mass times and 53 have confession times. Of the other 25, 21 have websites that refuse automated visits or don't open, and 4 have no working website; each is listed with a link.
- [x] **Unit 129 — Diocese of Cleveland: the other counties.** (L)
  - 88 more churches, in four regions: Akron, Lorain and Elyria, Mentor and Chardon, and Medina and Wooster. 58 have Mass times and 53 have confession times. Of the other 30, 28 have websites that refuse automated visits, and 2 have no working website; each is listed with a link. St. Anne in Rittman is left out: it has had no regular Masses since September 2025.
- [x] **Unit 130 — Diocese of Youngstown.** (L)
  - 83 more churches, in three regions: Youngstown and Salem, Warren and Ashtabula, and Canton and Kent. 82 have Mass times and 57 have confession times: 69 from the parish’s own website or one it shares, and 13 from the diocese’s online directory, marked as such, where the parish has no website of its own or one that refuses automated visits. The other one, a campus chapel, is listed with a link. Six more are left out, because their parish or the diocese lists no regular Mass there.
- [x] **Unit 131 — Diocese of Steubenville.** (M)
  - 54 more churches, in three regions: Steubenville and Carrollton, St. Clairsville and Cambridge, and Marietta and Athens. 31 have Mass times and 24 have confession times, all from the parish’s own website or one it shares. Of the other 23, 16 have websites that refuse automated visits or don’t open, and 7 have no website that could be found; each is listed with a link.

## Phases 15–22 — Every parish in the US

Requested by the owner on 2026-12-30 (`docs/owner-requests/2026-12-30.md`). The plan, with every diocese and its number of parishes, is in [`us-parishes.md`](us-parishes.md).

- [x] **Phase 15 — Groundwork** (Units 132–135): the reading tools in the repo, a page for each state, “Near me” across state lines, and a way to check saved times again. Before Michigan.
  - [x] **Units 133 and 134 — A page for each state, and “Near me” across state lines.** (L) `/parishes/times` lists the states, and Ohio, Indiana, Kentucky and West Virginia each have a page. The churches are kept in one file per diocese; no church or time changed. “Near me” looks at the dioceses close by, whichever state they are in, and also works before choosing a state. Sending in times starts with the state.
- [x] **Phase 16 — Ohio’s neighbors:** Indiana, Kentucky, West Virginia, Michigan and Pennsylvania.
  - [x] **Unit 136 — Indiana.** (L) 369 more churches, in fifteen regions of its five dioceses. 231 have Mass times and 182 have confession times: 196 from the parish’s own website or one it shares, and 35 from the diocese’s own directory (Fort Wayne-South Bend’s online, Evansville’s 2026 yearbook), marked as such. Of the other 138, 110 have websites that refuse automated visits or don’t open (nearly every parish in the Diocese of Lafayette), 7 have websites with no clear weekly schedule, and 21 have no working website that could be found; each is listed with a link.
  - [x] **Unit 137 — The rest of Kentucky.** (L) 245 more churches, in twelve regions of the Archdiocese of Louisville and the Dioceses of Lexington and Owensboro. 163 have Mass times and 118 have confession times: 122 from the parish’s own website or one it shares, and 41 from the diocese’s own directory (Lexington’s of December 2026, and Owensboro’s online where the parish’s page was updated in 2026), marked as such. Of the other 82, 34 have websites that refuse automated visits or don’t open, 4 have websites with no clear weekly schedule, and 44 have no working website that could be found; each is listed with a link. The Archdiocese of Louisville is planning to close or merge more churches: check its final plan when these are next read.
  - [x] **Unit 138 — West Virginia.** (M) 117 churches, missions and chapels, in six regions of the Diocese of Wheeling-Charleston. 99 have Mass times and 67 have confession times, all from the parish’s own website or one it shares. Of the other 18, 3 have websites that refuse automated visits or don’t open, 3 have websites with no clear weekly schedule, and 12 have no working website that could be found; each is listed with a link. The diocese’s directory gives no date for its times, so none were taken from it.
  - [x] **Unit 139 — Michigan, apart from Detroit.** (L) 453 churches, missions and chapels, in twenty-two regions of the Dioceses of Grand Rapids, Lansing, Kalamazoo, Saginaw, Gaylord and Marquette. 282 have Mass times and 213 have confession times: 236 from the parish’s own website or one it shares, and 46 from the diocese’s own directory (Grand Rapids’ parish pages and list of weekend Masses of 2026, and Saginaw’s of August 2026), marked as such. Of the other 171, 108 have websites that refuse automated visits or don’t open (nearly every parish in the Diocese of Kalamazoo), 7 have websites with no clear weekly schedule, and 56 have no working website that could be found; each is listed with a link.
  - [x] **Unit 141 — The Archdiocese of Detroit.** (L) 213 churches, missions and chapels, in eleven regions, which finishes Michigan. 117 have Mass times and 88 have confession times, all from the parish’s own website or one it shares. Of the other 96, 78 have websites that refuse automated visits or don’t open, 6 have websites with no clear weekly schedule, and 12 have no working website that could be found; each is listed with a link. The archdiocese’s parish finder gives no date for its times, so none were taken from it. Its parishes are being regrouped from July 2027 to July 2028: read them again then.
  - [x] **Unit 142 — Western Pennsylvania.** (L) 344 churches, missions and chapels, in twelve regions of the Dioceses of Pittsburgh, Greensburg, Erie and Altoona-Johnstown. 238 have Mass times and 170 have confession times: 223 from the parish’s own website or one it shares, and 15 from the Diocese of Erie’s directory of December 2026, marked as such. Of the other 106, 84 have websites that refuse automated visits or don’t open (nearly every parish in the Diocese of Pittsburgh), and 22 have no working website that could be found; each is listed with a link. The Diocese of Pittsburgh’s parishes are listed only at churches that could be confirmed as still in use, usually one or two each, because many have closed since 2019 and the lists that could be read are out of date.
  - [x] **Unit 143 — Eastern Pennsylvania, apart from Philadelphia.** (L) 319 churches, missions and chapels, in sixteen regions of the Dioceses of Harrisburg, Allentown and Scranton. 233 have Mass times and 173 have confession times, all from the parish’s own website or one it shares. Of the other 86, 74 have websites that refuse automated visits or don’t open, 5 have websites with no clear weekly schedule, and 7 have no working website that could be found; each is listed with a link. No times come from a diocese’s own site: Harrisburg’s answers some automated visits with a security check, and those of Allentown and Scranton give no date.
  - [x] **Unit 144 — The Archdiocese of Philadelphia.** (L) 235 churches, missions and chapels, in seven regions, which finishes Pennsylvania. 209 have Mass times and 174 have confession times: 160 from the parish’s own website or one it shares, and 49 from the archdiocese’s own page for the parish, where that page was changed in 2026, marked as such. Of the other 26, 23 have websites that refuse automated visits or don’t open, 2 have websites with no clear weekly schedule, and 1 has no working website that could be found; each is listed with a link. About a quarter of the archdiocese’s recently changed pages that could be compared with the parish’s own had at least one older time, so read those parishes’ own sites first when they can be opened.
- [ ] **Phase 17 — The rest of the Midwest:** 165 parishes left, 1 pull request, the Archdiocese of Dubuque, after January 15, 2027.
  - [x] **Unit 145 — The Archdiocese of Chicago.** (L) 305 churches, missions and shrines, in eleven regions, the first in Illinois. 213 have Mass times and 154 have confession times, all from the parish’s own website or one it shares. Of the other 92, 77 have websites that refuse automated visits or don’t open, 4 have websites with no clear weekly schedule, and 11 have no working website that could be found; each is listed with a link. The archdiocese’s directory of July 2026 gives no Mass times, so it was used only for names and addresses.
  - [x] **Unit 146 — More of Illinois.** (L) 353 churches, missions and chapels, in eighteen regions of the Dioceses of Joliet, Peoria and Belleville. 263 have Mass times and 181 have confession times, all from the parish’s own website or one it shares. Of the other 90, 51 have websites that refuse automated visits or don’t open, 8 have websites with no clear weekly schedule, and 31 have no working website that could be found; each is listed with a link. The dioceses’ directories give no date for their times, or none at all, so they were used only for names, addresses and links. Left for the last part of Illinois: the Dioceses of Rockford and Springfield in Illinois, whose own websites ask automated visitors to stay away.
  - [x] **Unit 147 — The Dioceses of Rockford and Springfield in Illinois.** (L) 244 churches, missions and chapels, in sixteen regions, which finishes Illinois. 163 have Mass times and 125 have confession times, all from the parish’s own website or one it shares. Of the other 81, 50 have websites that refuse automated visits or don’t open, 6 have websites with no clear weekly schedule, and 25 have no working website that could be found; each is listed with a link. St. Charles Borromeo in Charleston is listed with its Masses at the Newman Catholic Center while the church is renovated. Left out for now: St. Mary in Freeport, closed since November 2026 while its structure is checked.
  - [x] **Unit 148 — Wisconsin: the Archdiocese of Milwaukee and the Diocese of La Crosse.** (L) 373 churches, chapels, shrines and campus centers, in twenty-five regions. 282 have Mass times and 194 have confession times, all from the parish’s own website or one it shares. Of the other 91, 54 have websites that refuse automated visits or don’t open, 11 have websites with no clear weekly schedule, and 26 have no working website that could be found; each is listed with a link. Left out: St. Bernard in Wauwatosa, St. Catherine in Sharon and two chapels near Random Lake, whose parishes’ websites list no Masses there, and Our Lady of Czestochowa near Stanley, which has one Mass a month.
  - [x] **Unit 149 — Wisconsin: the Dioceses of Green Bay, Madison and Superior, which finish the state.** (L) 412 churches, chapels, shrines and campus centers, in twenty-seven regions. 191 have Mass times and 113 have confession times, all from the parish’s own website or one it shares except three, whose times come from the Diocese of Green Bay’s parish finder of December 2026 and are marked. Of the other 221, 202 have websites that refuse automated visits or don’t open, nearly all of Madison’s among them, 6 have websites with no clear weekly schedule, and 13 have no working website that could be found; each is listed with a link. Left out: the chapels at Ino, Moquah and Benoit, for which no Mass listing was found, and the Schoenstatt shrine in Madison.
  - [x] **Unit 150 — Minnesota: the Archdiocese of Saint Paul and Minneapolis and the Dioceses of Winona-Rochester and New Ulm.** (L) 350 churches, chapels and campus centers, in twenty-three regions. 216 have Mass times and 153 have confession times, all from the parish’s own website or one it shares except ten, whose times come from the archdiocese’s parish pages, each updated within the year, and are marked. Of the other 134, 125 have websites that refuse automated visits or don’t open, 3 have websites with no clear weekly schedule, and 6 have no working website that could be found; each is listed with a link. Left out: closed churches and small oratories without a weekly Mass, and St. Mary in Houston, St. Mary in Ellsworth, St. Olaf in Mabel and St. Paul in Minnesota City, for which no website was found.
  - [x] **Unit 151 — Minnesota: the Dioceses of Saint Cloud, Duluth and Crookston, which finish the state.** (L) 239 churches, chapels and campus centers, in sixteen regions. 143 have Mass times and 86 have confession times, all from the parish’s own website or one it shares. Of the other 96, 62 have websites that refuse automated visits or don’t open, most of Duluth’s among them, 2 have websites with no clear weekly schedule, and 32 have no working website that could be found; each is listed with a link. All three dioceses’ own websites ask automated visitors to stay away, so none was used. Left out: churches found to be closed, and Assumption of Our Lady in Menahga, which has no regular Mass. Saint Cloud is merging its parishes, [slowed by appeals](https://mprnews.org/story/2026/12/24/st-cloud-dioceses-plan-to-merge-catholic-parishes-close-churches-slowed-by-appeals): read them again when it has finished.
  - [x] **Unit 152 — Iowa apart from Dubuque, and Kansas City in Missouri.** (L) 323 churches, chapels and campus centers, in twelve regions of the Dioceses of Des Moines, Davenport, Sioux City and Kansas City-Saint Joseph. 186 have Mass times and 126 have confession times: 151 from the parish’s own website or one it shares, and 35 from the Diocese of Des Moines’ directory of December 2026, marked as such. Of the other 137, 85 have websites that refuse automated visits or don’t open, nearly all of Sioux City’s among them, 10 have websites with no clear weekly schedule, and 42 have no working website that could be found; each is listed with a link. The websites of the Dioceses of Davenport and Sioux City ask automated visitors to stay away, so neither was used. Left for later: the Archdiocese of Dubuque, whose temporary Mass schedules end on January 15, 2027.
  - [x] **Unit 153 — The rest of Missouri.** (L) 344 churches, chapels and campus centers, in twenty-two regions of the Archdiocese of Saint Louis and the Dioceses of Jefferson City and Springfield-Cape Girardeau, which finishes the state. 224 have Mass times and 145 have confession times: 192 from the parish’s own website or one it shares, and 32 from the Diocese of Jefferson City’s own page for the parish, where that page was changed in 2026, marked as such. Of the other 120, 72 have websites that refuse automated visits or don’t open, most of them in Saint Louis, 8 have websites with no clear weekly schedule, and 40 have no working website that could be found; each is listed with a link. The Archdiocese of Saint Louis’s parish pages give only an automatic date, so no times were taken from them, and the Diocese of Springfield-Cape Girardeau’s website asks automated visitors to stay away. Left out: St. George in Republic, a parish of the Ordinariate (Phase 22).
- [ ] **Phase 18 — The Northeast:** 2,535 parishes left, up to 12 pull requests.
  - [x] **Unit 154 — Maryland, Washington, DC and Delaware.** (L) 340 churches, chapels, shrines and campus centers, in seventeen regions of the Archdioceses of Baltimore and Washington and the Diocese of Wilmington. 260 have Mass times and 210 have confession times: 150 from the parish’s own website or one it shares, and 110 from the Archdiocese of Washington’s own directory (the part for the city dated October 2026, and the part for Maryland dated August 2026), marked as such, because most of its parishes’ websites refuse automated visits. Of the other 80, 74 have websites that refuse automated visits or don’t open (45 in the Archdiocese of Baltimore), 4 have websites with no clear weekly schedule, and 2 have no working website that could be found; each is listed with a link. The Archdiocese of Baltimore’s parish pages give no date, and the Diocese of Wilmington’s directory was put together in November 2025, so no times were taken from them. Left out: a few missions with Mass only in season or once a month, and the Ukrainian and Ge’ez Rite churches (Phase 22).
  - [x] **Unit 155 — Western New York.** (L) 283 churches, chapels, shrines and campus centers, in fifteen regions of the Dioceses of Buffalo and Rochester. 215 have Mass times and 131 have confession times, all from the parish’s own website or one it shares. Of the other 68, 58 have websites that refuse automated visits or don’t open, most of those around Olean and Wellsville among them, 5 have websites with no clear weekly schedule, and 5 have no working website that could be found; each is listed with a link. The Diocese of Buffalo’s directory is from September 2025, its web pages of weekend Masses are marked “as of June, 2025”, and the Diocese of Rochester’s lists give no date, so no times were taken from them. Left out: churches that the Diocese of Buffalo has closed, those open only in summer, and the Ordinariate’s parish in Rochester (Phase 22).
- [ ] **Phase 19 — The South:** 2,051 parishes, up to 12 pull requests.
- [ ] **Phase 20 — Texas and the Plains:** 2,295 parishes, up to 8 pull requests.
- [ ] **Phase 21 — The West:** 2,502 parishes, up to 16 pull requests.
- [ ] **Phase 22 — Eastern Catholic churches and the Ordinariate:** 698 parishes, up to 2 pull requests.

## Not planned yet

Each of these has a free version that stores nothing about visitors on our side. None is approved yet; the owner decides.

- **Prayer intentions** (`features.ui.prayerIntentions`). Collecting submissions needs storage and moderation. Free version: a private prayer list, saved only in the visitor's browser.
- **Weekly email digest.** Needs an email provider, subscriber storage and probably a paid domain. Free version: a calendar subscription (feasts, holy days and fasting days) for Apple, Google and Outlook calendars.

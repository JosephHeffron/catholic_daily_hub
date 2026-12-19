# Redesign: audit and plan

The owner's brief is "Catholic Daily Hub: Complete Luxury UI/UX Redesign": a calm, editorial, premium look that keeps every feature, data source, route and API. This file records the audit, the decisions taken, and what is done and still to do.

## 1. Audit (before the redesign)

Screenshots were taken of the live site on desktop (1366 px) and mobile (390 px).

**Global**
- The site title "Catholic Daily Hub" was an `<h1>` on every page. Pages with their own title had two `<h1>`s, and 15 pages had none of their own (home, day pages, parishes, widgets, plans, Sunday, bulletin, embed, offline…).
- The navigation was nine plain links in a wrapping row: no grouping, no marker for the current page, and three lines of links on a phone. It was not sticky.
- The footer was one line of links.
- Every link and button used the day's liturgical colour. In Advent the whole site turned violet, so the brand had no stable accent.
- Type: EB Garamond for headings, the system sans for body text. Small serif headings (widget tiles, Bible section labels) were hard to read.

**Home page and day pages (`DayCards`)**
- One 3-column grid of 15 cards, all of the same weight. The Gospel had no more emphasis than a novena.
- Grid rows stretch each card to the tallest in its row, so short cards (My Parish, Angelus, Reminders) sat above large empty areas.
- There was no section structure (daily, personal, explore, engagement) and no route into the site's other sections apart from the nav.

**Per page:** the pages were sound but plain. They shared the card style but had inconsistent title sizes, button shapes (`rounded-lg`, `rounded-xl`, `rounded-full`) and padding (`p-3`, `p-4`, `p-5`).

**Content checks**
- "Miracles" and "Biblical geography" exist only as quiz categories (`data/quiz.json`). There are no pages for them, and none will be invented. They are reached through Learn by topic.
- Sacred art already comes from authentic public-domain paintings (`data/art.json`, Wikimedia Commons). No stock or AI imagery is added.

## 2. Design system

**Colour (`lib/theme.ts`).** Every text/background pair is tested for WCAG AA in `tests/unit/theme.test.ts`.

| Token | Light | Dark | Use |
|---|---|---|---|
| page | #F8F6F0 ivory | #111419 | page background |
| surface | #FFFDF9 | #191E27 | cards |
| inset | #EFEAE0 parchment | #232934 | chips, inputs, panels |
| line | #E5E0D7 | #323A48 | borders |
| fg | #222222 charcoal | #F3EFE6 | body text |
| soft / muted | #45413C / #66625C | #D7D1C5 / #AAA499 | secondary text, captions |
| accent | #702C3B burgundy | #E6A9B6 | links, buttons, active page |
| gold | #B49A62 antique gold | #C8AE74 | rules and ornaments only |
| night | #191E27 | #0B0E13 | dark sections: hero, quiz band, footer |

- **Muted text.** The brief's warm gray #77736D is 3.9:1 on parchment, which fails AA. Muted text is #66625C instead.
- **Gold.** Gold is never body text on the light backgrounds. On the dark sections it is text-safe (`night-gold`).
- **Liturgical colour.** The day's colour stays as a liturgical marker: the thin band above the header, the colour chip, the Gospel's edge, the rosary numbers, progress bars. It is no longer the colour of every link.

**Type.** Both fonts come from `next/font`, self-hosted, so the CSP is unchanged.
- **Cormorant Garamond** (500–700) for display: `h1`, `h2`, large `h3`, prayers, quotes and Latin.
- **Inter** for text and small headings, since Cormorant is too thin below about 18 px.

**Shared classes (`app/globals.css`):**
- `.card` (hairline border, `rounded-xl`)
- `.eyebrow`, `.page-title`, `.page-lede`, `.section-title`, `.rule-gold`
- `.btn-primary`, `.btn-ghost`, `.more`
- one `:focus-visible` ring
- a global `prefers-reduced-motion` rule

## 3. Global components

- **Header.**
  - Sticky, with the wordmark (a link, not a heading) and the main nav: Today, Bible, Prayer ▾ (Rosary, Confession, Advent & Lent plans, Sunday with the family), Learn ▾ (Learn by topic, Latin), Quizzes, Calendar, Saints, Find a Parish (`lib/layout/nav.ts`).
  - The current page (or its section) has `aria-current="page"` and a burgundy underline.
  - Dropdowns open on click or keyboard. They close with Escape (focus returns to the button), on a click outside, on blur, and on navigation.
  - Phones get a Menu button with the full list, grouped.
- **Footer.** A dark section with four columns (Pray, Learn, Tools, About). It holds everything that left the top nav (Widgets, Install, For parishes, Bulletin, About, Privacy, Terms).
- **Headings.** One `<h1>` per page, the page's own title.

## 4. Pages

**Home / day pages (`DayCards`), in order:**
1. **Hero:** a dark section with the date, the celebration as the page's `<h1>`, colour, rank, season and any fasting notice. Beside it, the day's sacred art with its credit; that part can still be hidden.
2. **The Daily:**
   - Mass Readings, with the Gospel set apart on parchment with a liturgical-colour edge, and the "Pray with the Gospel" steps.
   - The saint and the prayer of the day beside them.
3. **Your day:** My Parish, the Angelus, reminders, and the seasonal plan with a progress bar.
4. **Explore:** eight tiles, each linking to an existing page (Bible, Rosary, Saints, Calendar, Latin, Confession, Plans, Find a Parish).
5. **Quiz band:** a dark section linking to the Daily Quiz and Learn by topic.
6. **More for the day:** the Rosary mysteries, Hours, quote, history, catechism, novenas and news. They sit in balanced columns, so cards of different lengths pack together. "Customise this page" follows.
   - Calendar day pages show sections 1, 2 and 6, plus the plan when there is one.

**Other pages:** they pick up the system through the shared classes. Page titles use `.page-title`. Buttons and quiz controls use the accent, while liturgical markers keep the day's colour. Cards are `p-5 sm:p-6`, and card titles are `text-2xl`.

## 5. Status

Done so far (on `claude/festive-davinci-5a7nrl`, not yet in a PR):
- Tokens and tests, fonts, shared classes.
- Header, nav and footer.
- The `DayCards` redesign.
- `<h1>` on every page, consistent titles, cards and buttons.
- A nav unit test (every link is a real page; active rule).
- e2e updates: the mobile Menu, the Learn dropdown, the new heading order.
- Axe passes on all 34 audited pages in both schemes.

Still to do:
1. **Per-page polish:**
   - an intro band for Bible, Calendar, Rosary, Latin, Saints, Quiz, Learn and Parishes;
   - a book grid on the Bible index;
   - a chapter reading width;
   - month-calendar cards;
   - parish result cards;
   - a quiz results band.
2. **Responsive pass at 360/390/768/1024/1440:**
   - hero art height on phones;
   - tap targets of 44 px or more;
   - no horizontal scroll.
3. **Dark scheme screenshots** of every page.
4. **Docs and wrap-up:**
   - update CLAUDE.md ("Look and theme", nav, fonts);
   - the OG image and `/embed/today` already read the tokens, but need checking with the new palette;
   - a PR, opened only on the owner's go-ahead.

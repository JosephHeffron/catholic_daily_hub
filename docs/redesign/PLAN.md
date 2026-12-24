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

| Token        | Light                | Dark              | Use                                    |
| ------------ | -------------------- | ----------------- | -------------------------------------- |
| page         | #F8F6F0 ivory        | #111419           | page background                        |
| surface      | #FFFDF9              | #191E27           | cards                                  |
| inset        | #EFEAE0 parchment    | #232934           | chips, inputs, panels                  |
| line         | #E5E0D7              | #323A48           | borders                                |
| fg           | #222222 charcoal     | #F3EFE6           | body text                              |
| soft / muted | #45413C / #66625C    | #D7D1C5 / #AAA499 | secondary text, captions               |
| accent       | #702C3B burgundy     | #E6A9B6           | links, buttons, active page            |
| gold         | #B49A62 antique gold | #C8AE74           | rules and ornaments only               |
| night        | #191E27              | #0B0E13           | dark sections: hero, quiz band, footer |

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
- `.field`, `.switch`, `.notice` (added when the later pages were checked, below)
- one `:focus-visible` ring
- a global `prefers-reduced-motion` rule

## 3. Global components

- **Header.**
  - Sticky, with the wordmark (a link, not a heading) and the main nav: Today, Bible, Prayer ▾ (Rosary, Confession, Advent & Lent plans, Sunday with the family), Learn ▾ (Learn by topic, Latin), Quizzes, Calendar, Saints, Find a Parish (`lib/layout/nav.ts`).
  - The current page (or its section) has `aria-current="page"` and a burgundy underline.
  - Dropdowns open on click or keyboard. They close with Escape (focus returns to the button), on a click outside, on blur, and on navigation.
  - Phones get a Menu button with the full list, grouped.
- **Light or dark.** A round sun/moon button at the end of the header, beside Menu on phones. The site follows the device until it is pressed; the choice stays in the browser, and pressing it back to what the device uses follows the device again. On screens narrower than 375px the Menu button shows its icon only, so that both fit.
- **Footer.** A dark section with four columns (Pray, Learn, Tools, About). It holds everything that left the top nav (Widgets, Install, For parishes, Bulletin, About, Privacy, Terms).
- **Headings.** One `<h1>` per page, the page's own title.

## 4. Pages

**Home / day pages (`DayCards`), in order:**

1. **Hero:** a dark section with the date, the celebration as the page's `<h1>`, colour, rank, season and any fasting notice. Beside it, the day's sacred art with its credit; that part can still be hidden.
2. **The Daily:**
   - Mass Readings, with the Gospel set apart on parchment with a liturgical-colour edge, and the "Pray with the Gospel" steps.
   - The saint and the prayer of the day beside them.
3. **Your day:** My Parish, the Angelus, reminders, and the seasonal plan with a progress bar.
4. **Explore:** eight tiles, each linking to an existing page (Bible, Rosary, Saints, Calendar, Latin, Confession, Plans, Find a Parish). (Replaced in Unit 110 by nine links inside the hero.)
5. **Quiz band:** a dark section linking to the Daily Quiz and Learn by topic.
6. **More for the day:** the Rosary mysteries, Hours, quote, history, catechism, novenas and news. They sit in balanced columns, so cards of different lengths pack together. "Customise this page" follows.
   - Calendar day pages show sections 1, 2 and 6, plus the plan when there is one.

**Other pages:** they pick up the system through the shared classes. Page titles use `.page-title`. Buttons and quiz controls use the accent, while liturgical markers keep the day's colour. Cards are `p-5 sm:p-6`, and card titles are `text-2xl`.

## 5. Status

Done:

- Tokens and tests, fonts, shared classes.
- Header, nav and footer.
- The `DayCards` redesign.
- One `<h1>` per page.
- `PageHeader` on Bible, the Bible books, Calendar (month links beside the title), Rosary (set chips), Latin, Saints, Quiz, Learn, Parishes, Confession, Plans and Widgets.
- A Bible index of book tiles by section; a centred chapter reading column (its sticky toolbar now sits under the header).
- Month-calendar cards with a large date.
- Buttons and quiz controls in the accent.
- Responsive pass:
  - no horizontal scrolling on any page at 360, 768 or 1024 px;
  - the standalone "more" links are at least 32 px tall;
  - the other small targets are links inside text lists or checkboxes with a clickable label (the WCAG 2.2 spacing and inline exceptions);
  - the hero painting is capped at 20rem on phones, 28rem on tablets and 30rem on wide screens, and always shows whole (`object-contain`), never cropped.
- Dark-scheme screenshots checked.
- CLAUDE.md updated.
- Tests: the nav unit test, e2e updates, and axe in both schemes.

Second pass (the remaining pages):

- About, Privacy and Terms use `.longform`. Their `prose` classes did nothing, since the typography plugin isn't installed, so their lists and subheadings had no styling.
- Install has a header and numbered steps.
- Embed builder: header, panels and a framed preview.
- Bulletin: header with the week links; the insert is framed like paper on screen and prints as before.
- Sunday prep: the dark hero like the day pages; its sections are now `h2` (they jumped from `h1` to `h3`).
- Plan pages: header with a "Go to today" button; larger day cards with a 44 px "Done" control.
- Parish results: two columns on wide screens; serif names, a distance chip, round buttons, and the times in a panel.
- Quiz and Learn results: a dark score header, and answers in panels edged in gold (correct) or burgundy.
- Two notices used raw amber classes; they now use tokens.
- A global `scroll-margin-top`, so anchors such as `#day-21` and `#readings` stop below the sticky header.
- Checkboxes and radios take the accent.

Later pages (the times table, accounts, quiz stats, Contribute, Questions and the owner's page), checked against this plan after Phase 13:

- They already used the tokens, fonts, cards and `PageHeader`.
- Account and Owner had no introduction under the title; they have one now.
- Text boxes came in four styles and two-way choices in three. Each has one shared class, `.field` and `.switch`, used on the earlier pages too.
- The times table's and Find a Parish's square buttons are round, and small text buttons (Delete, Report, Remove) use `.more`.
- The last square buttons, on the Rosary, the Latin texts, Today, Learn and the Daily Quiz's result, use `.btn-primary` and `.btn-ghost`. Square corners are for tiles (the Bible's books and chapters, calendar days, quiz answers) and text boxes.
- "Change password" and "Delete my account" have serif titles like the cards beside them. On a question's page, the number of replies is no longer larger than the question.

---
paths:
  - 'components/**'
  - 'app/**/*.tsx'
  - 'app/globals.css'
  - 'lib/theme.ts'
  - 'lib/layout/**'
  - 'lib/storedValue.ts'
  - 'tailwind.config.ts'
  - 'docs/redesign/**'
  - 'tests/unit/{layout,nav,theme,themeChoice}.test.ts'
  - 'tests/e2e/{a11y,theme}.spec.ts'
  - 'tests/e2e/nav.ts'
---

# Look and theme

**Look and theme (the redesign, `docs/redesign/PLAN.md`).**

- **Colours.**
  - The colours are CSS variables written by `themeCss()` (`lib/theme.ts`) into a `<style>` in `app/layout.tsx`.
  - There is a light scheme and a dark one. The site follows the device (`prefers-color-scheme`) until the visitor presses the sun/moon button in the header (`components/ThemeToggle.tsx`). The choice is `localStorage.theme` (`light` or `dark`), applied as `<html data-theme>` by an inline script before paint (`THEME_SCRIPT`, `lib/layout/themeChoice.ts`), and removed again when it is the same as the device's. `themeCss()` writes `color-scheme` too, so native inputs match. Tailwind's `dark:` follows the same rule, but colours come from the variables, so use it only to show something else in the dark.
  - The palette: ivory `page`, white-ish `surface`, parchment `inset`, a hairline `line`, charcoal `fg` with `soft`/`muted`, a burgundy `accent` (with `onAccent`) for links, buttons and the active page, antique `gold` for rules and ornaments only (never body text on the light backgrounds), and `night`/`nightFg`/`nightSoft`/`nightGold` for the dark sections (the hero, the quiz band, the footer).
  - Tailwind names them in `tailwind.config.ts`: `bg-page`, `bg-surface`, `bg-inset`, `border-line`, `text-fg`, `text-soft`, `text-muted`, `text-link` (= accent), `bg-accent`/`text-accent-ink`, `bg-gold`, `bg-night`/`text-night-fg`/`text-night-soft`/`text-night-gold`, and `bg-lit`/`text-lit-ink`/`text-lit-text`. Don't use raw palette classes such as `text-neutral-400`.
  - Add a colour in `lib/theme.ts`, not in CSS. `tests/unit/theme.test.ts` checks every text/background pair against WCAG AA, and axe runs in both schemes (`tests/e2e/a11y.spec.ts`).
  - The muted text is #66625C, not the brief's #77736D, which fails AA on parchment.
- **The liturgical colour** comes from a `data-lit="<color>"` attribute: on `<html>` for today's (the thin band above the header), and on `DayCards` for the page's date.
  - White shows as gold, and rose is used on Gaudete and Laetare.
  - It marks liturgical things only (the colour chip, the Gospel's edge, the rosary numbers, plan and novena progress, the month-calendar bars, the confession steps). Links and buttons use the accent.
- **Type.**
  - Both fonts come from `next/font/google`, self-hosted at build, so the CSP needs no change.
  - Cormorant Garamond (`font-serif`, 500–700) is for `h1`, `h2`, large `h3` (`font-serif` given explicitly), `.prayer` text, quotes and Latin.
  - Inter (`font-sans`) is the body text and small headings; Cormorant is too thin below about 18px.
  - `globals.css` turns off the `locl` forms for `:lang(la)`.
- **Shared classes** (`app/globals.css`, in `@layer components`):
  - `.card`, `.eyebrow`, `.page-title`, `.page-lede`, `.section-title`, `.rule-gold`;
  - `.btn-primary`, `.btn-ghost`, `.more`;
  - `.field` for every text box, list and search box (`components/FormField.tsx` adds its label, hint and error), `.switch` for a choice between two things, `.notice` for a short message in a card;
  - one `:focus-visible` ring;
  - a global `prefers-reduced-motion` rule.
- **Page titles.** Each page has exactly one `<h1>`, its own title. Most use `components/PageHeader.tsx` (eyebrow, title, gold rule, intro, optional `aside`). The layout's wordmark is a link, not a heading.
- **`DayCards`, in order:**
  1. the hero (a dark section with the date, the celebration as the `<h1>`, colour, rank, season and fasting, on the home page the nine `QUICK_LINKS` of `lib/layout/nav.ts`, and the sacred art beside it);
  2. "The Daily" (readings with the Gospel set apart and "Pray with the Gospel" as an `<h3>` inside the readings section, then the saint and the prayer);
  3. "Your day" (My Parish, Angelus, reminders, plan);
  4. a quiz band (home page only);
  5. "More for the day" in CSS columns (`columns-*`, `break-inside-avoid`) so cards of different lengths pack, then `CustomiseCard`.

  The "Pray with the Gospel" step numbers are CSS counters, so they aren't part of each step's text. To keep the page short, those steps, the Rosary mysteries and the headlines after the first three are folded in `<details>`; their headings and main buttons always show.

- **The OG image and `/embed/today`** use the same tokens.

**Header, menu and footer.** The layout has a sticky header with `SiteNav` (client; entries in `lib/layout/nav.ts`, `NAV`): Today, Bible, Prayer ▾ (Rosary, Confession, Advent & Lent plans, Sunday with the family, Mass & confession times), Learn ▾ (Learn by topic, Latin, Questions), Quizzes, Calendar, Saints, Find a Parish. The current page or section has `aria-current="page"` and an underline. Dropdowns open on click, close on Escape (focus back to the button), outside click, blur and navigation. Phones get a Menu button with the grouped list. A menu remembers the path it was opened on, so it closes by itself when the path changes. The dark footer has the `FOOTER` columns (Widgets, Install, For parishes, Bulletin, About, Privacy and Terms are there). `tests/unit/nav.test.ts` checks every link is a real page. e2e tests open the nav with `openMainNav` (`tests/e2e/nav.ts`).

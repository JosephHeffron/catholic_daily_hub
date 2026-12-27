---
paths:
  - 'lib/bible/**'
  - 'lib/utils/{latin,searchKey}.ts'
  - 'app/{bible,latin}/**'
  - 'data/latin.json'
  - 'data/bible/**'
  - 'components/{BibleContinue,BibleLink,BibleProgress,LatinSearch,LatinText}.tsx'
  - 'scripts/build-bible.mjs'
  - 'tests/unit/{bible,latin}.test.ts'
---

# The Bible and Learn Latin

**The Bible.** `/bible` lists the 73 books of the Douay–Rheims Bible (Challoner revision, public domain) in its own order, grouped by testament and section, with the modern name first and the Douay name beside it (`lib/bible/books.ts`: slugs, names, chapter counts, `adjacentChapter`). `/bible/[book]` is a grid of chapters, and `/bible/[book]/[chapter]` (about 1,330 static pages) shows Challoner's chapter summary and the verses (`id="v<n>"`), with round previous/next links that cross books. The text is `data/bible/<slug>.json`, read at build time by `lib/bible/text.ts` (server only, `fs`). `scripts/build-bible.mjs` built it from two public copies of the same text; see its header before rebuilding. It leaves out Challoner's cross-reference notes, and a unit test checks every book's chapter count. Psalms use the Douay (Vulgate) numbering. The readings card links each citation to its chapter here (`bibleHref`, `lib/bible/cite.ts`), mapping USCCB's NABRE numbering for the Psalms, Malachi 3:19–24 and Joel 3–4, as well as to USCCB. `normalizeCitation` first fixes the forms USCCB writes irregularly: a Psalm with no book name or no space (`137:1-2`, `Psalm103:1`), the misspelt `Sirarch`, and Esther's Greek additions (`Esther C:12` → Douay Esther 14:1). The last chapter opened is kept in `localStorage.bibleLastRead` for "Continue reading" (`BibleProgress`, `BibleContinue`). Never add a copyrighted translation (NABRE, NRSV, RSV-CE…).

**Learn Latin.** `/latin` lists the texts in `data/latin.json` (`lib/utils/latin.ts`), grouped by `kind` in the order of `LATIN_KINDS` (Mass, prayers, Marian antiphons, hymns, Christmas carols), with a search box (`components/LatinSearch.tsx`, matching titles and every line in both languages through `searchKey`). Each text has a static page, `/latin/[slug]`, where `components/LatinText.tsx` shows each verse's Latin (`lang="la"`, serif; `globals.css` turns off Cormorant Garamond's `locl` forms for `:lang(la)`, which would otherwise draw u as V) beside its English (stacked on phones), and a "Hide English" switch turns each English verse into a "Show English" button; nothing is stored. Stanzas pair Latin and English by verse, so their line counts may differ, and `refrain: true` marks a repeated refrain. The Latin is public domain; the English is a traditional public-domain translation or our own literal one, never ICEL (a unit test checks for ICEL phrases). _Puer natus in Bethlehem_'s English was supplied by the owner and is kept as given. _In dulci jubilo_ mixes German lines with the Latin, as its note says.

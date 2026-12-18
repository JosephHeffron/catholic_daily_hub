# Phase 6 drafts: Units 34–66 (Ruth to Habakkuk)

These are the finished drafts for the Phase 6 units that are still open in `docs/ROADMAP.md`. Each holds 20 questions of our own on one book, four at each level. All of them passed `bookmerge.cjs` against master on 2026-12-18.

Nothing here is served by the site. The bank is `data/quiz.json`, and a draft joins it only when its unit is merged. Delete this folder, and its line in the `ignores` of `eslint.config.mjs`, when Unit 66 merges.

## Draft format

`book-<slug>.cjs` exports an array. The correct option comes first; the script shuffles the positions so the answers spread evenly over A–D.

```js
{ l: 1,                     // level 1–5
  s: 'eat-book',            // id becomes bible-<slug>-<s>
  q: 'Question?',
  o: ['correct', 'wrong', 'wrong', 'wrong'],
  e: 'Explanation.',
  src: 'Ezekiel 3:1–3',
  link: 'ezekiel/3',        // Douay chapter, becomes /bible/ezekiel/3
  chk: 'sweet as honey',    // must appear in that Douay chapter
  ctx: '…' }                // optional context
```

## What `bookmerge.cjs` checks

- valid, unique ids, with no question repeating one already in the bank;
- four distinct options;
- the link points into the same book, and the chapter exists;
- `chk` appears in the chapter;
- every “curly-quoted” passage of 12 characters or more in `e` appears word for word in the chapter;
- no ICEL phrases;
- at least 20 questions, and at least 3 at each level.

Two rules follow from the quote check:
- **No “…” inside a quotation.** Split the quote in two instead.
- **Quotes that aren’t Bible text** go in ‘single quotes’.

## Using the scripts

Dry run, which checks only:

```bash
node scripts/phase6/bookmerge.cjs ruth
```

Run one unit:

```bash
bash scripts/phase6/unit.sh ruth 34 "Ruth" <session-url>
```

This merges the draft into `data/quiz.json` and adds the slug to `BOOK_QUIZZES_DONE` in `tests/unit/quiz.test.ts`. It also ticks the roadmap line and updates the question total in CLAUDE.md. It then runs lint and the tests, commits, pushes the current branch (or `$BRANCH`) and opens the PR, printing its number.

After each squash-merge, reset the branch to `origin/master` before running the next unit. Check that the commit attribution lines in `unit.sh` match the current session.

## Units, in order

Each line gives the slug, the unit number and the roadmap name, as `unit.sh` expects them.

| Slug | Unit | Roadmap name |
|---|---|---|
| `ruth` | 34 | Ruth |
| `1-samuel` | 35 | 1 Samuel (1 Kings) |
| `2-samuel` | 36 | 2 Samuel (2 Kings) |
| `1-kings` | 37 | 1 Kings (3 Kings) |
| `2-kings` | 38 | 2 Kings (4 Kings) |
| `1-chronicles` | 39 | 1 Chronicles (1 Paralipomenon) |
| `2-chronicles` | 40 | 2 Chronicles (2 Paralipomenon) |
| `ezra` | 41 | Ezra (1 Esdras) |
| `nehemiah` | 42 | Nehemiah (2 Esdras) |
| `tobit` | 43 | Tobit (Tobias) |
| `judith` | 44 | Judith |
| `esther` | 45 | Esther |
| `job` | 46 | Job |
| `psalms` | 47 | Psalms |
| `proverbs` | 48 | Proverbs |
| `ecclesiastes` | 49 | Ecclesiastes |
| `song-of-songs` | 50 | Song of Songs (Canticle of Canticles) |
| `wisdom` | 51 | Wisdom |
| `sirach` | 52 | Sirach (Ecclesiasticus) |
| `isaiah` | 53 | Isaiah (Isaias) |
| `jeremiah` | 54 | Jeremiah (Jeremias) |
| `lamentations` | 55 | Lamentations |
| `baruch` | 56 | Baruch |
| `ezekiel` | 57 | Ezekiel (Ezechiel) |
| `daniel` | 58 | Daniel |
| `hosea` | 59 | Hosea (Osee) |
| `joel` | 60 | Joel |
| `amos` | 61 | Amos |
| `obadiah` | 62 | Obadiah (Abdias) |
| `jonah` | 63 | Jonah (Jonas) |
| `micah` | 64 | Micah (Micheas) |
| `nahum` | 65 | Nahum |
| `habakkuk` | 66 | Habakkuk (Habacuc) |

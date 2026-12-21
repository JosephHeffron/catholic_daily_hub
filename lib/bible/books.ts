// Unit 23: the Bible. The books of the Douay–Rheims Bible (Challoner revision) in its own
// order, with the modern names used in our URLs and by USCCB. No text here, so it is safe to
// import anywhere; the text is in data/bible/<slug>.json (read by lib/bible/text.ts).

export type Testament = 'old' | 'new'
export type BibleBook = {
  /** URL slug, from the modern name. */
  slug: string
  /** Modern name, as USCCB and most Bibles print it. */
  name: string
  /** The Douay–Rheims name, when it differs. */
  drName?: string
  testament: Testament
  group: string
  chapters: number
}

const b = (
  slug: string,
  name: string,
  chapters: number,
  group: string,
  testament: Testament,
  drName?: string,
): BibleBook => ({ slug, name, chapters, group, testament, ...(drName ? { drName } : {}) })

const P = 'The Pentateuch',
  H = 'The historical books',
  W = 'The wisdom books',
  R = 'The prophets',
  M = 'The Maccabees'
const G = 'The Gospels',
  A = 'The Acts of the Apostles',
  L = 'The letters',
  V = 'Revelation'

export const BOOKS: BibleBook[] = [
  b('genesis', 'Genesis', 50, P, 'old'),
  b('exodus', 'Exodus', 40, P, 'old'),
  b('leviticus', 'Leviticus', 27, P, 'old'),
  b('numbers', 'Numbers', 36, P, 'old'),
  b('deuteronomy', 'Deuteronomy', 34, P, 'old'),
  b('joshua', 'Joshua', 24, H, 'old', 'Josue'),
  b('judges', 'Judges', 21, H, 'old'),
  b('ruth', 'Ruth', 4, H, 'old'),
  b('1-samuel', '1 Samuel', 31, H, 'old', '1 Kings'),
  b('2-samuel', '2 Samuel', 24, H, 'old', '2 Kings'),
  b('1-kings', '1 Kings', 22, H, 'old', '3 Kings'),
  b('2-kings', '2 Kings', 25, H, 'old', '4 Kings'),
  b('1-chronicles', '1 Chronicles', 29, H, 'old', '1 Paralipomenon'),
  b('2-chronicles', '2 Chronicles', 36, H, 'old', '2 Paralipomenon'),
  b('ezra', 'Ezra', 10, H, 'old', '1 Esdras'),
  b('nehemiah', 'Nehemiah', 13, H, 'old', '2 Esdras'),
  b('tobit', 'Tobit', 14, H, 'old', 'Tobias'),
  b('judith', 'Judith', 16, H, 'old'),
  b('esther', 'Esther', 16, H, 'old'),
  b('job', 'Job', 42, W, 'old'),
  b('psalms', 'Psalms', 150, W, 'old'),
  b('proverbs', 'Proverbs', 31, W, 'old'),
  b('ecclesiastes', 'Ecclesiastes', 12, W, 'old'),
  b('song-of-songs', 'Song of Songs', 8, W, 'old', 'Canticle of Canticles'),
  b('wisdom', 'Wisdom', 19, W, 'old'),
  b('sirach', 'Sirach', 51, W, 'old', 'Ecclesiasticus'),
  b('isaiah', 'Isaiah', 66, R, 'old', 'Isaias'),
  b('jeremiah', 'Jeremiah', 52, R, 'old', 'Jeremias'),
  b('lamentations', 'Lamentations', 5, R, 'old'),
  b('baruch', 'Baruch', 6, R, 'old'),
  b('ezekiel', 'Ezekiel', 48, R, 'old', 'Ezechiel'),
  b('daniel', 'Daniel', 14, R, 'old'),
  b('hosea', 'Hosea', 14, R, 'old', 'Osee'),
  b('joel', 'Joel', 3, R, 'old'),
  b('amos', 'Amos', 9, R, 'old'),
  b('obadiah', 'Obadiah', 1, R, 'old', 'Abdias'),
  b('jonah', 'Jonah', 4, R, 'old', 'Jonas'),
  b('micah', 'Micah', 7, R, 'old', 'Micheas'),
  b('nahum', 'Nahum', 3, R, 'old'),
  b('habakkuk', 'Habakkuk', 3, R, 'old', 'Habacuc'),
  b('zephaniah', 'Zephaniah', 3, R, 'old', 'Sophonias'),
  b('haggai', 'Haggai', 2, R, 'old', 'Aggeus'),
  b('zechariah', 'Zechariah', 14, R, 'old', 'Zacharias'),
  b('malachi', 'Malachi', 4, R, 'old', 'Malachias'),
  b('1-maccabees', '1 Maccabees', 16, M, 'old', '1 Machabees'),
  b('2-maccabees', '2 Maccabees', 15, M, 'old', '2 Machabees'),
  b('matthew', 'Matthew', 28, G, 'new'),
  b('mark', 'Mark', 16, G, 'new'),
  b('luke', 'Luke', 24, G, 'new'),
  b('john', 'John', 21, G, 'new'),
  b('acts', 'Acts', 28, A, 'new'),
  b('romans', 'Romans', 16, L, 'new'),
  b('1-corinthians', '1 Corinthians', 16, L, 'new'),
  b('2-corinthians', '2 Corinthians', 13, L, 'new'),
  b('galatians', 'Galatians', 6, L, 'new'),
  b('ephesians', 'Ephesians', 6, L, 'new'),
  b('philippians', 'Philippians', 4, L, 'new'),
  b('colossians', 'Colossians', 4, L, 'new'),
  b('1-thessalonians', '1 Thessalonians', 5, L, 'new'),
  b('2-thessalonians', '2 Thessalonians', 3, L, 'new'),
  b('1-timothy', '1 Timothy', 6, L, 'new'),
  b('2-timothy', '2 Timothy', 4, L, 'new'),
  b('titus', 'Titus', 3, L, 'new'),
  b('philemon', 'Philemon', 1, L, 'new'),
  b('hebrews', 'Hebrews', 13, L, 'new'),
  b('james', 'James', 5, L, 'new'),
  b('1-peter', '1 Peter', 5, L, 'new'),
  b('2-peter', '2 Peter', 3, L, 'new'),
  b('1-john', '1 John', 5, L, 'new'),
  b('2-john', '2 John', 1, L, 'new'),
  b('3-john', '3 John', 1, L, 'new'),
  b('jude', 'Jude', 1, L, 'new'),
  b('revelation', 'Revelation', 22, V, 'new', 'Apocalypse'),
]

export function bookBySlug(slug: string): BibleBook | null {
  return BOOKS.find((x) => x.slug === slug) ?? null
}

/** The book's title for display: "Sirach (Ecclesiasticus)". */
export function bookTitle(book: BibleBook): string {
  return book.drName ? `${book.name} (${book.drName})` : book.name
}

export type ChapterRef = { book: BibleBook; chapter: number }

/** The chapter before or after, across books; null at Genesis 1 and Revelation 22. */
export function adjacentChapter(slug: string, chapter: number, step: 1 | -1): ChapterRef | null {
  const i = BOOKS.findIndex((x) => x.slug === slug)
  if (i < 0) return null
  const next = chapter + step
  if (next >= 1 && next <= BOOKS[i].chapters) return { book: BOOKS[i], chapter: next }
  const other = BOOKS[i + step]
  if (!other) return null
  return { book: other, chapter: step === 1 ? 1 : other.chapters }
}

export function chapterPath(slug: string, chapter: number): string {
  return `/bible/${slug}/${chapter}`
}

/** Old and New Testament, each split into its groups, in order. */
export function booksByGroup(testament: Testament): { group: string; books: BibleBook[] }[] {
  const out: { group: string; books: BibleBook[] }[] = []
  for (const book of BOOKS.filter((x) => x.testament === testament)) {
    const last = out.at(-1)
    if (last?.group === book.group) last.books.push(book)
    else out.push({ group: book.group, books: [book] })
  }
  return out
}

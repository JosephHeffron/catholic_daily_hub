import { bookBySlug } from './books'

// Unit 23: "Continue reading". The last chapter opened is kept only in this browser's
// localStorage, under bibleLastRead, as {"book": "<slug>", "chapter": <n>}.

export const LAST_READ_KEY = 'bibleLastRead'
export type LastRead = { book: string; chapter: number }

/** The stored value if it names a real chapter, else null. */
export function parseLastRead(raw: string | null): LastRead | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as LastRead
    const book = typeof v?.book === 'string' ? bookBySlug(v.book) : null
    return book && Number.isInteger(v.chapter) && v.chapter >= 1 && v.chapter <= book.chapters
      ? { book: book.slug, chapter: v.chapter }
      : null
  } catch {
    return null
  }
}

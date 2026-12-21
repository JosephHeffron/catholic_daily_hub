import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// Unit 23: the text of the Douay–Rheims Bible, one JSON file per book (built by
// scripts/build-bible.mjs). Server only: the pages are static, so this runs at build time.

export type BibleChapter = {
  /** Challoner's one-line summary of the chapter. */
  summary?: string
  /** Headings before a verse, by verse number: Psalm 118's Hebrew letters, a note on Psalm 9. */
  headings?: Record<string, string>
  verses: string[]
}

const cache = new Map<string, BibleChapter[]>()

export function bookText(slug: string): BibleChapter[] {
  let chapters = cache.get(slug)
  if (!chapters) {
    chapters = (
      JSON.parse(readFileSync(join(process.cwd(), 'data', 'bible', `${slug}.json`), 'utf8')) as {
        chapters: BibleChapter[]
      }
    ).chapters
    cache.set(slug, chapters)
  }
  return chapters
}

export function chapterText(slug: string, chapter: number): BibleChapter | null {
  return bookText(slug)[chapter - 1] ?? null
}

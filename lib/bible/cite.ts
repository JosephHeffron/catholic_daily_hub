import { BOOKS, chapterPath, type BibleBook } from './books'

// Unit 23: turns a Mass reading's citation (USCCB's, e.g. "Isaiah 7:10-14" or "Psalm 24:1-2,
// 3-4ab") into a link to the chapter in our Douay–Rheims Bible.
//
// USCCB follows the NABRE, which numbers some chapters differently from the Douay–Rheims.
// The Psalms differ most (the Douay follows the Greek and Latin numbering), so a Psalm links to
// its chapter only. Malachi 3:19–24 and Joel 3–4 are mapped too; elsewhere the first verse is
// linked as cited, which may be off by a verse or two in a few places.

const book = (slug: string) => BOOKS.find(b => b.slug === slug)!
const ALIASES: [string, BibleBook][] = [
  ['Psalm', book('psalms')],
  ['Song of Solomon', book('song-of-songs')],
]
/** Every name a citation may start with, longest first ("1 John" before "John"). */
const NAMES: [string, BibleBook][] = [...BOOKS.map((b): [string, BibleBook] => [b.name, b]), ...ALIASES]
  .sort((a, b) => b[0].length - a[0].length)

/** A Psalm's chapter in the Douay–Rheims, from its number in the NABRE (Hebrew numbering). */
export function vulgatePsalm(psalm: number, verse = 1): number {
  if (psalm <= 8 || psalm >= 148) return psalm
  if (psalm <= 10) return 9
  if (psalm <= 113) return psalm - 1
  if (psalm <= 115) return 113
  if (psalm === 116) return verse >= 10 ? 115 : 114
  if (psalm <= 146) return psalm - 1
  return verse >= 12 ? 147 : 146 // Psalm 147
}

export type BibleLink = { href: string; book: BibleBook; chapter: number }

export function bibleHref(citation: string): BibleLink | null {
  const ref = citation.trim()
  const hit = NAMES.find(([name]) => ref.startsWith(`${name} `))
  if (!hit) return null
  const [name, target] = hit
  const m = /^(\d+)(?::(\d+))?/.exec(ref.slice(name.length + 1))
  if (!m) return null
  let chapter = Number(m[1])
  let verse = m[2] ? Number(m[2]) : undefined
  if (target.slug === 'psalms') {
    chapter = vulgatePsalm(chapter, verse)
    verse = undefined
  } else if (target.slug === 'malachi' && chapter === 3 && verse && verse >= 19) {
    chapter = 4
    verse -= 18
  } else if (target.slug === 'joel' && chapter === 3) {
    chapter = 2
    verse = (verse ?? 1) + 27
  } else if (target.slug === 'joel' && chapter === 4) {
    chapter = 3
  }
  if (chapter < 1 || chapter > target.chapters) return null
  return { href: chapterPath(target.slug, chapter) + (verse && verse > 1 ? `#v${verse}` : ''), book: target, chapter }
}

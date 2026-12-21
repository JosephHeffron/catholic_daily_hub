import { BOOKS, chapterPath, type BibleBook } from './books'

// Unit 23: turns a Mass reading's citation (USCCB's, e.g. "Isaiah 7:10-14" or "Psalm 24:1-2,
// 3-4ab") into a link to the chapter in our Douay–Rheims Bible.
//
// USCCB follows the NABRE, which numbers some chapters differently from the Douay–Rheims.
// The Psalms differ most (the Douay follows the Greek and Latin numbering), so a Psalm links to
// its chapter only. Malachi 3:19–24 and Joel 3–4 are mapped too; elsewhere the first verse is
// linked as cited, which may be off by a verse or two in a few places.

const book = (slug: string) => BOOKS.find((b) => b.slug === slug)!
const ALIASES: [string, BibleBook][] = [
  ['Psalm', book('psalms')],
  ['Song of Solomon', book('song-of-songs')],
]
/** Every name a citation may start with, longest first ("1 John" before "John"). */
const NAMES: [string, BibleBook][] = [
  ...BOOKS.map((b): [string, BibleBook] => [b.name, b]),
  ...ALIASES,
].sort((a, b) => b[0].length - a[0].length)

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

/** Esther's Greek additions as the NABRE letters them (C:1-30), in the Douay's chapters 13–14. */
function estherAddition(nums: string): string | null {
  const first = Number(/\d+/.exec(nums)?.[0])
  if (!first) return null
  // C:1-11 is Douay 13:8-18; C:12-30 is Douay 14:1-19.
  const [chapter, shift] = first <= 11 ? [13, 7] : [14, -11]
  return `Esther ${chapter}:${nums.replace(/\d+/g, (n) => String(Number(n) + shift))}`
}

/**
 * Puts the few forms USCCB writes irregularly into the usual "Book chapter:verses" form:
 * a Psalm with no book name ("137:1-2, 3") or no space ("Psalm103:1-2"), the misspelt
 * "Sirarch", and Esther's Greek additions ("Esther C:12, 14-16").
 */
export function normalizeCitation(citation: string): string {
  const ref = citation.trim()
  if (/^\d+:\d/.test(ref)) return `Psalm ${ref}`
  if (/^Psalm\d/.test(ref)) return `Psalm ${ref.slice(5)}`
  if (ref.startsWith('Sirarch ')) return `Sirach ${ref.slice(8)}`
  const esther = /^Esther C:(.+)$/.exec(ref)
  if (esther) return estherAddition(esther[1]) ?? ref
  return ref
}

export function bibleHref(citation: string): BibleLink | null {
  const ref = normalizeCitation(citation)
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
  return {
    href: chapterPath(target.slug, chapter) + (verse && verse > 1 ? `#v${verse}` : ''),
    book: target,
    chapter,
  }
}

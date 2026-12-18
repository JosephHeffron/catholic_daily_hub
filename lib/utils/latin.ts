import data from '@/data/latin.json'

// Unit 21: /latin, Catholic prayers and hymns in Latin with English side by side.
// The texts are in data/latin.json (see its _note on licensing).

export type LatinKind = 'hymn' | 'mass' | 'prayer' | 'antiphon'
/** One verse: its Latin and English lines. Paired by verse, so the line counts may differ. */
export type LatinStanza = { la: string[]; en: string[]; refrain?: boolean }
export type LatinText = {
  slug: string
  title: string
  english: string
  kind: LatinKind
  season?: string
  note: string
  translation: string
  stanzas: LatinStanza[]
}

export const LATIN_TEXTS = data.texts as LatinText[]

/** The groups on /latin, in order. */
export const LATIN_KINDS: { kind: LatinKind; heading: string }[] = [
  { kind: 'hymn', heading: 'Hymns and carols' },
  { kind: 'mass', heading: 'The Mass' },
  { kind: 'prayer', heading: 'Prayers' },
  { kind: 'antiphon', heading: 'Marian antiphons' },
]

export function latinBySlug(slug: string): LatinText | null {
  return LATIN_TEXTS.find(t => t.slug === slug) ?? null
}

/** Everything the search box matches: both titles, the season and every line. */
export function latinSearchText(t: LatinText): string {
  return [t.title, t.english, t.season ?? '', ...t.stanzas.flatMap(s => [...s.la, ...s.en])].join(' ')
}

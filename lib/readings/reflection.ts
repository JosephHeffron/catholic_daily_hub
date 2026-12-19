import reflections from '@/data/gospelReflections.json'

// Our own reflection on the Gospel of the day, keyed by the citation as USCCB writes it.
// Written by hand in our own words; it never quotes the Gospel's text (that would be the
// NABRE's, which is copyrighted). Days without one use the season's reflections instead.

const BY_CITATION = reflections as Record<string, string>

/** Our reflection on this Gospel, or null when we have not written one. */
export function gospelReflectionFor(citation: string): string | null {
  return Object.hasOwn(BY_CITATION, citation) ? BY_CITATION[citation] : null
}

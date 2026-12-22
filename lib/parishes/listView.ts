import { searchKey } from '@/lib/utils/searchKey'
import type { Parish } from './types'

export type ParishSort = 'distance' | 'name'

/** Lower case, no accents or punctuation, "St"/"Sts" spelled out, so "st. peter" finds "Saint Peter". */
function nameKey(s: string): string {
  return searchKey(s)
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\bsts\b/g, 'saints')
    .replace(/\bst\b/g, 'saint')
    .trim()
}

/** True when every word of `query` is in the church's name or one of its other names. */
export function matchesName(parish: Parish, query: string): boolean {
  const words = nameKey(query).split(' ').filter(Boolean)
  if (!words.length) return true
  const names = [parish.name, ...(parish.aka ?? [])].map(nameKey).join(' | ')
  return words.every((w) => names.includes(w))
}

/** The results the finder shows: filtered by name, then nearest first or A–Z. */
export function viewParishes(parishes: Parish[], query: string, sort: ParishSort): Parish[] {
  const list = parishes.filter((p) => matchesName(p, query))
  const byDistance = (a: Parish, b: Parish) =>
    (a.distanceMiles ?? Infinity) - (b.distanceMiles ?? Infinity)
  return list.sort(
    sort === 'name'
      ? (a, b) => nameKey(a.name).localeCompare(nameKey(b.name)) || byDistance(a, b)
      : (a, b) => byDistance(a, b) || nameKey(a.name).localeCompare(nameKey(b.name)),
  )
}

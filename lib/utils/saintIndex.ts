import { addDays, toISODate } from './date'
import { calendarEntry, RANKS, splitCelebrations } from './calendar'
import { shortCelebrationName } from './saints'
import type { LiturgicalDay } from '../types'

// Server only: romcal must not reach the client bundle (it evaluates code, which the CSP
// forbids). The client imports only the type and lib/utils/searchKey.ts.
// Unit 20: /saints, every saint and feast of a year from romcal, offline. Each links to
// its day page, which has the Wikipedia summary and the Vatican News link.

export type SaintIndexEntry = {
  /** YYYY-MM-DD */
  date: string
  name: string
  /** The name without the roles romcal appends ("Saint John of the Cross"). */
  short: string
  rank: LiturgicalDay['rank']
  href: string
}

const KEPT = new Set(['SOLEMNITY', 'FEAST', 'MEMORIAL', 'OPT_MEMORIAL', 'COMMEMORATION'])

export function saintIndex(year: number): SaintIndexEntry[] {
  const out: SaintIndexEntry[] = []
  for (let d = new Date(year, 0, 1); d.getFullYear() === year; d = addDays(d, 1)) {
    const entry = calendarEntry(d)
    if (!KEPT.has(entry.type)) continue
    const date = toISODate(d)
    const href = `/calendar/${date.replaceAll('-', '/')}`
    for (const name of splitCelebrations(entry.name)) {
      out.push({ date, name, short: shortCelebrationName(name), rank: RANKS[entry.type], href })
    }
  }
  return out
}

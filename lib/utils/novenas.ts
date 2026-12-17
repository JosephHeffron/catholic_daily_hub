import { easterSunday } from '@/lib/utils/easter'
import { addDays, toISODate } from '@/lib/utils/date'
import type { Novena } from '@/lib/types'

type NovenaDef = { name: string; feast: string; feastDate: (year: number) => Date }

/**
 * Traditional novenas, each prayed on the nine days before its feast. Movable
 * feasts are counted from Easter: Divine Mercy Sunday (Easter + 7, so the novena
 * starts on Good Friday), Pentecost (Easter + 49, starting the day after the
 * Ascension), the Sacred Heart (Easter + 68, the Friday after Corpus Christi week).
 * Fixed feasts keep their traditional date even in a year when the feast is moved.
 */
const NOVENAS: NovenaDef[] = [
  { name: 'Novena to St. Joseph', feast: 'St. Joseph', feastDate: y => new Date(y, 2, 19) },
  { name: 'Divine Mercy Novena', feast: 'Divine Mercy Sunday', feastDate: y => addDays(easterSunday(y), 7) },
  { name: 'Novena to the Holy Spirit', feast: 'Pentecost', feastDate: y => addDays(easterSunday(y), 49) },
  { name: 'Novena to the Sacred Heart', feast: 'the Sacred Heart of Jesus', feastDate: y => addDays(easterSunday(y), 68) },
  { name: 'Novena for the Assumption', feast: 'the Assumption', feastDate: y => new Date(y, 7, 15) },
  { name: 'Novena to St. Jude', feast: 'Sts. Simon and Jude', feastDate: y => new Date(y, 9, 28) },
  { name: 'Novena to the Immaculate Conception', feast: 'the Immaculate Conception', feastDate: y => new Date(y, 11, 8) },
  { name: 'Novena to Our Lady of Guadalupe', feast: 'Our Lady of Guadalupe', feastDate: y => new Date(y, 11, 12) },
  { name: 'Christmas Novena', feast: 'Christmas', feastDate: y => new Date(y, 11, 25) },
]

const DAY_MS = 86_400_000

function dayNumber(d: Date): number {
  // Whole days since the epoch for the local calendar date (DST-safe).
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS)
}

/** Novenas running on `date`, with the day (1–9) each is on, in feast order. */
export function activeNovenas(date: Date): Novena[] {
  const today = dayNumber(date)
  const out: Novena[] = []
  for (const n of NOVENAS) {
    const feast = n.feastDate(date.getFullYear())
    const daysBefore = dayNumber(feast) - today
    if (daysBefore >= 1 && daysBefore <= 9) {
      out.push({ name: n.name, day: 10 - daysBefore, feast: n.feast, feastDate: toISODate(feast) })
    }
  }
  return out.sort((a, b) => a.feastDate.localeCompare(b.feastDate))
}

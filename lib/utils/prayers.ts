import data from '@/data/prayers.json'
import type { Prayer } from '@/lib/types'

type Entry = Prayer & { seasons?: string[] }

const daily = data.daily as Entry[]
const general = daily.filter((p) => !p.seasons)

function strip({ seasons: _seasons, ...p }: Entry): Prayer {
  return p
}

function dayOfYear(d: Date): number {
  return Math.round(
    (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 1)) /
      86_400_000,
  )
}

/**
 * Prayer of the day. In a season with prayers of its own (Advent, Christmas,
 * Lent, the Triduum, Easter, Ordinary Time's Salve Regina), every other day is one
 * of those; the other days rotate through the general prayers.
 */
export function prayerForDate(date: Date, season: string): Prayer {
  const n = dayOfYear(date)
  const seasonal = daily.filter((p) => p.seasons?.includes(season))
  if (season === 'Triduum') return strip(seasonal[n % seasonal.length])
  if (seasonal.length > 0 && n % 2 === 0) return strip(seasonal[(n / 2) % seasonal.length])
  return strip(general[Math.floor(n / 2) % general.length])
}

/** The Angelus, or the Regina Caeli that replaces it in Eastertide. */
export function angelusPrayer(season: string): Prayer {
  return season === 'Easter' ? data.reginaCaeli : data.angelus
}

/** A daily prayer by its id (e.g. "act-of-contrition"), or null. */
export function prayerById(id: string): Prayer | null {
  const p = daily.find((e) => e.id === id)
  return p ? strip(p) : null
}

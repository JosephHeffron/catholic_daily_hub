// Catholic churches that OpenStreetMap doesn't tag as Catholic (no `denomination`), checked by
// hand and listed in data/confirmedParishes.json, so the finder still shows them. Only add a
// church after checking that it is Catholic. Tagging it in OSM is the better fix; this list then
// only keeps the name the parish uses.

import data from '@/data/confirmedParishes.json'
import { haversineMiles } from './distance'
import type { Parish } from './types'

export type ConfirmedParish = {
  /** Shown instead of OSM's name. */
  name: string
  /** Other names the parish goes by. */
  aka?: string[]
  /** Used only when OSM lists no website. */
  website?: string
  /** For the backup search, when Overpass can't be reached. */
  lat: number
  lon: number
  /** Leave out the Cathedral/Basilica badge (e.g. a former cathedral still named so). */
  noTitle?: boolean
  /** Why it is on the list. */
  note: string
}

export const CONFIRMED_PARISHES: Readonly<Record<string, ConfirmedParish>> = data

export const CONFIRMED_IDS = Object.keys(CONFIRMED_PARISHES)

export function confirmedParish(id: string): ConfirmedParish | undefined {
  return Object.hasOwn(CONFIRMED_PARISHES, id) ? CONFIRMED_PARISHES[id] : undefined
}

/** The parish with our list's name, other names and website (only if OSM has none). */
export function applyConfirmed(parish: Parish): Parish {
  const c = confirmedParish(parish.id)
  if (!c) return parish
  const out: Parish = { ...parish, name: c.name, website: parish.website ?? c.website }
  if (c.aka?.length) out.aka = c.aka
  if (c.noTitle) delete out.title
  return out
}

/** Listed parishes within `radiusMiles` of `center`, from the list's own coordinates. */
export function confirmedNear(center: { lat: number; lon: number }, radiusMiles: number): Parish[] {
  return CONFIRMED_IDS.flatMap((id) => {
    const c = CONFIRMED_PARISHES[id]
    const distance = haversineMiles(center, c)
    if (distance > radiusMiles) return []
    const parish = applyConfirmed({ id, name: c.name, lat: c.lat, lon: c.lon })
    return [{ ...parish, distanceMiles: Math.round(distance * 10) / 10 }]
  })
}

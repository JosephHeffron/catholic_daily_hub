// Catholic churches that OpenStreetMap doesn't tag as Catholic (no `denomination`), checked by
// hand and listed in data/confirmedParishes.json, so the finder still shows them. Only add a
// church after checking that it is Catholic. Tagging it in OSM is the better fix; this list then
// only keeps the name the parish uses. A church can also be listed because the website OSM gives
// is no longer its own (`replacesHost`); once OSM lists another, OSM's is used again.

import data from '@/data/confirmedParishes.json'
import { haversineMiles } from './distance'
import type { Parish } from './types'

export type ConfirmedParish = {
  /** Shown instead of OSM's name. */
  name: string
  /** Other names the parish goes by. */
  aka?: string[]
  /** Used when OSM lists no website, or one on `replacesHost`. */
  website?: string
  /** The host (without www) of a website OSM lists that is no longer the church's. */
  replacesHost?: string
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

function isOn(website: string, host: string): boolean {
  try {
    return new URL(website).hostname.replace(/^www\./, '') === host
  } catch {
    return false
  }
}

/**
 * The parish with our list's name, other names and website (only if OSM has none, or a wrong
 * one). Also run on parishes read back from a cache or the browser, so a correction is immediate.
 */
export function applyConfirmed(parish: Parish): Parish {
  const c = confirmedParish(parish.id)
  if (!c) return parish
  const wrong = c.replacesHost && parish.website && isOn(parish.website, c.replacesHost)
  const website = wrong ? c.website : (parish.website ?? c.website)
  const out: Parish = { ...parish, name: c.name, website }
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

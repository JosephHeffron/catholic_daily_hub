import areas from '@/data/times/areas.json'
import { haversineMiles } from './distance'
import { DIOCESES, type Diocese, type DioceseSlug, type TimesChurch } from './timesTable'

// Which dioceses' lists are worth opening, and how a browser gets one. Safe in client components:
// areas.json holds only the box around each diocese's churches (scripts/times/areas.mjs).

type Place = { lat: number; lon: number }

/** The dioceses that may have a church within `miles` of a place. */
export function diocesesNear(place: Place, miles: number): Diocese[] {
  return DIOCESES.filter(({ slug }) => {
    const [south, west, north, east] = areas[slug].box
    const nearest = {
      lat: Math.min(Math.max(place.lat, south), north),
      lon: Math.min(Math.max(place.lon, west), east),
    }
    return haversineMiles(place, nearest) <= miles
  })
}

const lists = new Map<DioceseSlug, Promise<TimesChurch[]>>()

/** A diocese's churches from app/api/parishes/times/[diocese]; asked for once per visit. */
export function fetchDiocese(slug: DioceseSlug): Promise<TimesChurch[]> {
  const known = lists.get(slug)
  if (known) return known
  const list = fetch(`/api/parishes/times/${slug}`).then(async (res) => {
    if (!res.ok) throw new Error(`No list for ${slug}`)
    return ((await res.json()) as { churches: TimesChurch[] }).churches
  })
  lists.set(slug, list)
  // A list that didn't arrive is asked for again next time.
  list.catch(() => lists.delete(slug))
  return list
}

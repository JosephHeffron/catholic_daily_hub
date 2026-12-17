import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { nominatim } from './nominatim'

// ZIP code or city → coordinates, with OpenStreetMap's Nominatim, only when a visitor
// submits the form, cached for 30 days.

const TTL = 30 * 24 * 3600

export type Place = { lat: number; lon: number; label: string }

export function normalizeQuery(q: string): string {
  return q.trim().replace(/\s+/g, ' ').toLowerCase()
}

type NominatimHit = { lat?: string; lon?: string; display_name?: string }

/** Parses Nominatim's jsonv2 answer; null when it found nothing usable. */
export function parseNominatim(json: unknown): Place | null {
  if (!Array.isArray(json) || json.length === 0) return null
  const hit = json[0] as NominatimHit
  const lat = Number(hit.lat)
  const lon = Number(hit.lon)
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  return {
    lat,
    lon,
    label: String(hit.display_name ?? '')
      .split(',')
      .slice(0, 3)
      .join(',')
      .trim(),
  }
}

/** Looks up a US ZIP code or "City, State". Throws when Nominatim is unreachable. */
export async function geocode(query: string): Promise<Place | null> {
  const q = normalizeQuery(query)
  const key = `geocode:${q}`
  const cached = await cacheGet<Place | { none: true }>(key)
  if (cached) return 'none' in cached ? null : cached

  const place = parseNominatim(await nominatim('search', { q, countrycodes: 'us', limit: '1' }))
  await cacheSet(key, place ?? { none: true }, place ? TTL : 24 * 3600)
  return place
}

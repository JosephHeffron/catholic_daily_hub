import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { fetchWithTimeout } from '@/lib/utils/http'

// ZIP code or city → coordinates, with OpenStreetMap's Nominatim. Its usage policy asks for
// an identifying User-Agent, at most one request a second, no autocomplete, and caching:
// we call it only when a visitor submits the form, space calls out, and cache for 30 days.

export const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search'
const TTL = 30 * 24 * 3600

export type Place = { lat: number; lon: number; label: string }

let lastCall = 0

async function politeWait() {
  const wait = lastCall + 1100 - Date.now()
  lastCall = Math.max(Date.now(), lastCall + 1100)
  if (wait > 0) await new Promise(r => setTimeout(r, wait))
}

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

  await politeWait()
  const url = `${NOMINATIM_URL}?${new URLSearchParams({ q, format: 'jsonv2', countrycodes: 'us', limit: '1' })}`
  const res = await fetchWithTimeout(url, { timeoutMs: 5000, accept: 'application/json' })
  if (!res.ok) throw new Error(`nominatim ${res.status}`)
  const place = parseNominatim(await res.json())
  await cacheSet(key, place ?? { none: true }, place ? TTL : 24 * 3600)
  return place
}

import { fetchWithTimeout } from '@/lib/utils/http'

// OpenStreetMap's Nominatim, shared by geocoding and the parish-directory backup. Its usage
// policy asks for an identifying User-Agent (fetchWithTimeout sends ours), at most one
// request a second, no autocomplete, and caching, which the callers do.

export const NOMINATIM = 'https://nominatim.openstreetmap.org'

let lastCall = 0
let spacingMs = 1100

/** Tests only: shorten the spacing between calls. */
export function setNominatimSpacing(ms: number) {
  spacingMs = ms
  lastCall = 0
}

/** Spaces calls at least 1.1 s apart (per server instance). */
async function politeWait() {
  const wait = lastCall + spacingMs - Date.now()
  lastCall = Math.max(Date.now(), lastCall + spacingMs)
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
}

/** GET `/{endpoint}` with jsonv2 output. Throws on network errors and on non-JSON answers. */
export async function nominatim(
  endpoint: 'search' | 'lookup',
  params: Record<string, string>,
): Promise<unknown> {
  await politeWait()
  const url = `${NOMINATIM}/${endpoint}?${new URLSearchParams({ ...params, format: 'jsonv2' })}`
  const res = await fetchWithTimeout(url, { timeoutMs: 6000, accept: 'application/json' })
  // Nominatim answers rate limiting with an HTML page (status 429 or 629).
  if (!res.ok) throw new Error(`nominatim ${res.status}`)
  return res.json()
}

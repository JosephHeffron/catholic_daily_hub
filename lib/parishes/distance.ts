const EARTH_RADIUS_MILES = 3958.8

const rad = (deg: number) => (deg * Math.PI) / 180

/** Great-circle distance in miles. */
export function haversineMiles(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const dLat = rad(b.lat - a.lat)
  const dLon = rad(b.lon - a.lon)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Two decimals is about 1 km: enough to find nearby churches, too coarse to pinpoint a home. */
export function roundCoord(n: number): number {
  return Math.round(n * 100) / 100
}

export const MILES_TO_METERS = 1609.344

export const RADIUS_OPTIONS = [5, 10, 25, 50] as const
export type RadiusMiles = (typeof RADIUS_OPTIONS)[number]

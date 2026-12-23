/**
 * The church's own page on OpenStreetMap, where anyone with a (free) account there can correct
 * it, or null if `id` isn't an OSM id such as "way-123". A link only: we send nothing.
 */
export function osmPageUrl(id: string): string | null {
  const m = /^(node|way|relation)-(\d{1,15})$/.exec(id)
  return m ? `https://www.openstreetmap.org/${m[1]}/${m[2]}` : null
}

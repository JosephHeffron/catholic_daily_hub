/** The production address, used for absolute links: metadata, sitemap, robots, RSS. */
export const DEFAULT_SITE_URL = 'https://catholicdailyhub.vercel.app'

export const SITE_NAME = 'Catholic Daily Hub'
export const SITE_DESCRIPTION =
  'The liturgical day, Mass readings, saints, prayers and news, refreshed every morning.'

/** `SITE_URL` without a trailing slash, or the production address. */
export function siteUrl(): string {
  const raw = process.env.SITE_URL?.trim()
  if (raw) {
    try {
      const u = new URL(raw)
      if (u.protocol === 'https:' || u.protocol === 'http:') return u.origin
    } catch {
      // fall through to the default
    }
  }
  return DEFAULT_SITE_URL
}

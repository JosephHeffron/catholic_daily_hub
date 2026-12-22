import { cacheIncr } from '@/lib/utils/cache'

/**
 * Hourly limits on the parish routes, counted with `cacheIncr`, so they hold across serverless
 * instances when Redis is configured (each instance counts alone without it). An uncached search
 * can take most of a minute and many Nominatim requests, so these stay well above what a
 * visitor needs and well below what Nominatim's usage policy and the function budget allow.
 */
export const SEARCHES_PER_HOUR = 20
export const DETAILS_PER_HOUR = 60
/** Site-wide: Nominatim backup searches started in an hour, whoever asked. */
export const BACKUPS_PER_HOUR = 300

/** Seconds until a limited visitor may try again (at most): sent as `Retry-After`. */
export const RETRY_AFTER_SECONDS = 3600

export const LIMIT_MESSAGE =
  'You have looked up parishes many times in the last hour. Please try again a little later.'

/** The visitor's address as Vercel passes it, as `proxy.ts` reads it. */
export function clientIp(headers: Headers): string {
  return (
    headers.get('x-real-ip') || headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  )
}

/** The UTC hour, `YYYY-MM-DDTHH`: a rate window, not a calendar day. */
export function hourKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 13)
}

async function within(key: string, limit: number): Promise<boolean> {
  return (await cacheIncr(key, RETRY_AFTER_SECONDS)) <= limit
}

/** Counts one parish search from `ip`; false once this hour's limit is used up. */
export function allowSearch(ip: string): Promise<boolean> {
  return within(`rl:parish:search:${ip}:${hourKey()}`, SEARCHES_PER_HOUR)
}

/** Counts one parish details lookup from `ip`; false once this hour's limit is used up. */
export function allowDetails(ip: string): Promise<boolean> {
  return within(`rl:parish:details:${ip}:${hourKey()}`, DETAILS_PER_HOUR)
}

/** Takes one of this hour's site-wide Nominatim backup runs; false once they are used up. */
export function takeBackup(): Promise<boolean> {
  return within(`rl:parish:backup:${hourKey()}`, BACKUPS_PER_HOUR)
}

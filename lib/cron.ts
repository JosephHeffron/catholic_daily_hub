/**
 * Decide whether a request may run the cron prewarm.
 * - With CRON_SECRET set (production): require `Authorization: Bearer <CRON_SECRET>`,
 *   which is exactly what Vercel Cron sends.
 * - Without CRON_SECRET: allowed outside production (local dev, tests), refused in production
 *   so an unconfigured deployment is never open to anyone.
 */
export function isAuthorizedCron(
  authHeader: string | null,
  env: { CRON_SECRET?: string; NODE_ENV?: string } = process.env,
): boolean {
  const secret = env.CRON_SECRET
  if (!secret) return env.NODE_ENV !== 'production'
  return timingSafeEqual(authHeader ?? '', `Bearer ${secret}`)
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

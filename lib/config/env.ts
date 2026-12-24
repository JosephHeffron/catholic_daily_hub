import { z } from 'zod'
import { isValidTimeZone } from '@/lib/utils/date'

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  RATE_LIMIT: z.string().optional().default(''),
  UPSTASH_REDIS_REST_URL: z.string().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  KV_REST_API_URL: z.string().optional(),
  KV_REST_API_TOKEN: z.string().optional(),
  SOURCE_READINGS_BASE_URL: z.string().optional().default('https://bible.usccb.org'),
  SOURCE_HOURS_BASE_URL: z.string().optional().default('https://universalis.com'),
  SENTRY_DSN: z.string().optional(),
  // Unused while the paid Claude features are off (lib/config/features.ts). Optional.
  ANTHROPIC_API_KEY: z.string().optional(),
  // Absolute links (metadata, sitemap, RSS). Defaults to the production address.
  SITE_URL: z.union([z.literal(''), z.string().url()]).optional(),
  // Decides what "today" is. Any IANA zone, e.g. America/Chicago.
  SITE_TIMEZONE: z
    .string()
    .optional()
    .refine((tz) => !tz || isValidTimeZone(tz), {
      message: 'must be an IANA time zone such as America/New_York',
    }),
  // Required in production for /api/cron/prewarm; Vercel Cron sends it as a Bearer token.
  CRON_SECRET: z.string().optional(),
  // The username of the owner's own account, which opens /owner. Create the account first.
  OWNER_USERNAME: z.string().optional(),
})

let parsed: z.infer<typeof EnvSchema> | null = null

export function getEnv() {
  if (!parsed) {
    const res = EnvSchema.safeParse(process.env)
    if (!res.success) {
      // Construct concise error message
      const issues = res.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
      throw new Error(`Invalid environment configuration: ${issues}`)
    }
    parsed = res.data
  }
  return parsed
}

/** Validate at server start (called from instrumentation.ts) and warn about missing production settings. */
export function validateEnvAtStartup() {
  const env = getEnv()
  if (env.NODE_ENV === 'production' && !env.CRON_SECRET) {
    console.warn(
      '[env] CRON_SECRET is not set: /api/cron/prewarm will refuse every request, so the daily refresh will not run.',
    )
  }
}

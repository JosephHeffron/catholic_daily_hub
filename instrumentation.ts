import type { Instrumentation } from 'next'

// Runs once when the Next.js server starts.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { validateEnvAtStartup } = await import('@/lib/config/env')
    validateEnvAtStartup()

    // Error reporting is optional: Sentry is loaded only when SENTRY_DSN is set.
    if (process.env.SENTRY_DSN) {
      const Sentry = await import('@sentry/nextjs')
      Sentry.init({
        dsn: process.env.SENTRY_DSN,
        environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
        release: process.env.VERCEL_GIT_COMMIT_SHA,
        // Errors only: no performance tracing, and nothing about the visitor.
        tracesSampleRate: 0,
        dataCollection: {
          userInfo: false,
          cookies: false,
          httpHeaders: false,
          httpBodies: [],
          urlQueryParams: false,
        },
      })
    }
  }
}

/** Server errors from pages, routes and the proxy go to Sentry when it is configured. */
export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || !process.env.SENTRY_DSN) return
  const Sentry = await import('@sentry/nextjs')
  Sentry.captureRequestError(...args)
}

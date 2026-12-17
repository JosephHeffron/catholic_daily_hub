import { describe, it, expect } from 'vitest'
import { isAuthorizedCron } from '@/lib/cron'

describe('isAuthorizedCron', () => {
  const prod = { NODE_ENV: 'production', CRON_SECRET: 's3cret' }

  it('accepts the exact bearer token Vercel Cron sends', () => {
    expect(isAuthorizedCron('Bearer s3cret', prod)).toBe(true)
  })

  it('rejects a missing or wrong token', () => {
    expect(isAuthorizedCron(null, prod)).toBe(false)
    expect(isAuthorizedCron('Bearer wrong!', prod)).toBe(false)
    expect(isAuthorizedCron('s3cret', prod)).toBe(false)
  })

  it('refuses everything in production when no secret is configured', () => {
    expect(isAuthorizedCron(null, { NODE_ENV: 'production' })).toBe(false)
    expect(isAuthorizedCron('Bearer ', { NODE_ENV: 'production' })).toBe(false)
  })

  it('allows local development without a secret', () => {
    expect(isAuthorizedCron(null, { NODE_ENV: 'development' })).toBe(true)
  })
})

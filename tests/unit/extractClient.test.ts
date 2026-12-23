import { afterEach, describe, expect, it, vi } from 'vitest'

const made: { timeout: number; maxRetries: number }[] = []
vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    constructor(opts: { timeout: number; maxRetries: number }) {
      made.push(opts)
    }
  },
}))

describe('the Claude client for parish times', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('gives up in time for the pattern-matching fallback to run', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test')
    const { extractionAvailable } = await import('@/lib/parishes/extract')
    const { maxDuration } = await import('@/app/api/parishes/[id]/route')
    expect(extractionAvailable()).toBe(true)
    expect(made).toHaveLength(1)
    const [{ timeout, maxRetries }] = made
    // Reading the site comes first, so Claude gets at most half of the route's time.
    expect(timeout * (maxRetries + 1)).toBeLessThanOrEqual((maxDuration * 1000) / 2)
  })
})

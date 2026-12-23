import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const root = path.join(__dirname, '../..')
const config = JSON.parse(readFileSync(path.join(root, 'vercel.json'), 'utf8')) as {
  crons: { path: string }[]
  functions?: Record<string, { supportsCancellation?: boolean }>
}

describe('vercel.json', () => {
  // Without the flag req.signal never aborts on Vercel. With it Vercel may end the function when
  // the visitor leaves, so routes that should finish and cache their work must not have it.
  it('turns on request cancellation for the parish search only', () => {
    const cancellable = Object.entries(config.functions ?? {})
      .filter(([, f]) => f.supportsCancellation)
      .map(([file]) => file)
    expect(cancellable).toEqual(['app/api/parishes/search/route.ts'])
    expect(existsSync(path.join(root, cancellable[0]))).toBe(true)
  })

  it('keeps the daily prewarm', () => {
    expect(config.crons.map((c) => c.path)).toEqual(['/api/cron/prewarm'])
  })
})

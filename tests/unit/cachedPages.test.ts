import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// With generateStaticParams, Next builds a page on its first visit and answers 500 if anything it
// calls makes a `no-store` request, as the Redis client does. Tests have no Redis, so check the code.
describe('pages cached after their first visit', () => {
  const pages = readdirSync('app', { recursive: true, encoding: 'utf8' })
    .filter((f) => /(^|[\\/])page\.tsx$/.test(f))
    .map((f) => ({ file: f, code: readFileSync(`app/${f}`, 'utf8') }))
  const cached = pages.filter((p) => p.code.includes('export function generateStaticParams'))

  it('include the month and bulletin pages', () => {
    const files = cached.map((p) => p.file.replaceAll('\\', '/'))
    expect(files).toContain('calendar/[yyyy]/[mm]/page.tsx')
    expect(files).toContain('bulletin/[yyyy]/[mm]/[dd]/page.tsx')
  })

  it.each(cached)('$file reads neither the adapters nor the cache', ({ code }) => {
    // savedReadingsFor only looks up data/readings.json.
    const imports = code.replace("import { savedReadingsFor } from '@/lib/adapters/readings'", '')
    expect(imports).not.toMatch(/from '@\/lib\/(today|adapters\/[^']*|utils\/cache)'/)
  })
})

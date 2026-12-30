import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const source = (file: string) => readFileSync(path.join(__dirname, '../..', file), 'utf8')

// The home page's cards import these files, so a value import from schema.ts would send zod
// (about 31 KB gzipped) to every visitor.
describe('the home page bundle', () => {
  it.each(['lib/parishes/next.ts', 'lib/parishes/timesTable.ts', 'lib/reminders/schedule.ts'])(
    '%s takes only types from the parish schema',
    (file) => {
      const imports = source(file).match(/^import[^;]*?from '[^']+'/gms) ?? []
      expect(imports.length).toBeGreaterThan(0)
      for (const line of imports.filter((i) => /\/schema'$/.test(i)))
        expect(line).toMatch(/^import type /)
    },
  )

  it('days.ts imports nothing', () => {
    expect(source('lib/parishes/days.ts')).not.toMatch(/^\s*(import|export .* from)\b/m)
  })
})

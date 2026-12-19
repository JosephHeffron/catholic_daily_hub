import { describe, expect, it } from 'vitest'
import { CONFIRMED_PARISHES } from '@/lib/parishes/confirmed'
import { isParishId } from '@/lib/parishes/directory'

describe('data/confirmedParishes.json', () => {
  it('lists each church by OSM id with a name, coordinates, an https website and a reason', () => {
    const entries = Object.entries(CONFIRMED_PARISHES)
    expect(entries.length).toBeGreaterThan(0)
    for (const [id, c] of entries) {
      expect(isParishId(id), id).toBe(true)
      expect(c.name.trim(), id).not.toBe('')
      expect(Math.abs(c.lat), id).toBeLessThanOrEqual(90)
      expect(Math.abs(c.lon), id).toBeLessThanOrEqual(180)
      if (c.website) expect(new URL(c.website).protocol, id).toBe('https:')
      for (const name of c.aka ?? []) expect(name.trim(), id).not.toBe('')
      expect(c.note.length, id).toBeGreaterThan(20)
    }
  })
})

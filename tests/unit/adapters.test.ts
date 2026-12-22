import { describe, it, expect } from 'vitest'
import { getByDate as getReadings } from '@/lib/adapters/readings'
import { getByDate as getHours } from '@/lib/adapters/hours'
import { getByDate as getLiturgical } from '@/lib/adapters/liturgical'

const today = new Date(2025, 9, 20)

describe('adapters fallbacks', () => {
  it('readings returns a restricted link-only structure (network is off in unit tests)', async () => {
    const r = await getReadings(today)
    expect(r.canDisplayFullText).toBe(false)
    expect(r.restricted).toBe(true)
    expect(r.link).toBe('https://bible.usccb.org/bible/readings/102025.cfm')
    expect(r.reflection.length).toBeGreaterThan(0)
  })

  it('hours returns restricted links only', async () => {
    const h = await getHours(today, today)
    expect(h.restricted).toBe(true)
    expect(h.date).toBe('2025-10-20')
    expect(h.hours.length).toBe(5)
    expect(JSON.stringify(h)).not.toMatch(/\.mp3/)
  })

  it('liturgical returns a safe day object', async () => {
    const l = await getLiturgical(today)
    expect(l.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(typeof l.season).toBe('string')
    expect(['green', 'white', 'red', 'violet', 'rose', 'black']).toContain(l.color)
  })
})

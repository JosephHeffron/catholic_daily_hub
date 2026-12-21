import { describe, it, expect, vi, afterEach } from 'vitest'
import written from '@/data/saintBios.json'
import { saintBioFor, type SaintBio } from '@/lib/saints/bios'
import { saintIndex } from '@/lib/utils/saintIndex'
import { parseYMD } from '@/lib/utils/date'

const entries = Object.entries(written as Record<string, SaintBio>)

// Every celebration romcal gives in 2026–2028, with the months it falls in.
const months = new Map<string, Set<number>>()
for (const year of [2026, 2027, 2028]) {
  for (const e of saintIndex(year)) {
    const m = months.get(e.name) ?? new Set<number>()
    m.add(Number(e.date.slice(5, 7)))
    months.set(e.name, m)
  }
}

// The months whose celebrations have all been written up (one batch per quarter).
const COVERED_MONTHS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])

describe('our saint write-ups (data/saintBios.json)', () => {
  it('are keyed by names romcal gives in 2026–2028', () => {
    expect(entries.map(([name]) => name).filter((name) => !months.has(name))).toEqual([])
  })

  it('are 40–90 words, with any patronage as a list of names', () => {
    for (const [name, { bio, patronage, ...rest }] of entries) {
      expect(rest, name).toEqual({})
      const words = bio.split(/\s+/).length
      expect(words, name).toBeGreaterThanOrEqual(40)
      expect(words, name).toBeLessThanOrEqual(90)
      if (patronage) {
        expect(patronage.length, name).toBeGreaterThan(0)
        for (const p of patronage) expect(p.trim().length, name).toBeGreaterThan(0)
      }
    }
  })

  it('cover every celebration of the months written so far', () => {
    const missing = [...months]
      .filter(([name, m]) => [...m].every((n) => COVERED_MONTHS.has(n)) && !saintBioFor(name))
      .map(([name]) => name)
    expect(missing).toEqual([])
  })

  it('returns null for a name we have not written up', () => {
    expect(saintBioFor('Saint Nobody')).toBeNull()
    expect(saintBioFor('constructor')).toBeNull()
  })
})

describe('the saint adapter', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.resetModules()
  })

  it('uses our write-up without asking Wikipedia, so no credit is needed', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const { getByDate } = await import('@/lib/adapters/saint')
    const [s] = await getByDate(parseYMD(2027, 1, 28)) // Saint Thomas Aquinas
    const ours = saintBioFor('Saint Thomas Aquinas, Priest and Doctor')!
    expect(s).toMatchObject({
      name: 'Saint Thomas Aquinas, Priest and Doctor',
      kind: 'saint',
      bio: ours.bio,
      patronage: ours.patronage,
    })
    expect(s.attribution).toBeUndefined()
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})

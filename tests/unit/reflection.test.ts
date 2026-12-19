import { describe, it, expect, vi, afterEach } from 'vitest'
import written from '@/data/gospelReflections.json'
import reflections from '@/data/reflections.json'
import saved from '@/data/readings.json'
import { gospelReflectionFor } from '@/lib/readings/reflection'
import { passageText } from '@/lib/readings/blurb'
import { gospelRef } from '@/lib/utils/gospel'
import { parseYMD } from '@/lib/utils/date'

const entries = Object.entries(written as Record<string, string>)
const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]+/g, ' ').split(/\s+/).filter(Boolean)

describe('our Gospel reflections (data/gospelReflections.json)', () => {
  it('each reflects on a passage in our Bible, in 25–70 words', () => {
    expect(entries.length).toBeGreaterThanOrEqual(66)
    for (const [citation, text] of entries) {
      expect(passageText(citation), citation).not.toBeNull()
      const words = text.split(/\s+/).length
      expect(words, citation).toBeGreaterThanOrEqual(25)
      expect(words, citation).toBeLessThanOrEqual(70)
    }
  })

  it('are in our own words: no run of 8 words copied from the Douay–Rheims passage', () => {
    const copied: string[] = []
    for (const [citation, text] of entries) {
      const source = ` ${norm(passageText(citation)!.verses.join(' ')).join(' ')} `
      const w = norm(text)
      for (let i = 0; i + 8 <= w.length; i++) {
        const run = w.slice(i, i + 8).join(' ')
        if (source.includes(` ${run} `)) copied.push(`${citation}: "${run}"`)
      }
    }
    expect(copied).toEqual([])
  })

  it('cover the Gospel of every Sunday and solemnity in the saved table', () => {
    const missing: string[] = []
    for (const [date, entry] of Object.entries(saved as Record<string, { title?: string; refs: { kind: string; ref: string }[] }>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
      const sunday = new Date(`${date}T12:00:00Z`).getUTCDay() === 0
      if (!sunday && !/Solemnity|Nativity|Christmas/.test(entry.title ?? '')) continue
      const gospel = gospelRef(entry as never)
      if (gospel && !gospelReflectionFor(gospel.ref)) missing.push(`${date} ${gospel.ref}`)
    }
    expect(missing).toEqual([])
  })

  it('returns null for a Gospel we have not written on', () => {
    expect(gospelReflectionFor('John 21:25')).toBeNull()
    expect(gospelReflectionFor('constructor')).toBeNull()
  })
})

describe('the readings adapter', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.resetModules()
  })

  it('uses our reflection on the day’s Gospel, from the saved table', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'))
    const { getByDate } = await import('@/lib/adapters/readings')
    const r = await getByDate(parseYMD(2027, 3, 28)) // Easter Sunday: John 20:1-9
    expect(gospelRef(r)?.ref).toBe('John 20:1-9')
    expect(r.reflection).toBe(gospelReflectionFor('John 20:1-9'))
  })

  it('uses the season’s reflection when there is no Gospel to reflect on', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'))
    const { getByDate } = await import('@/lib/adapters/readings')
    const r = await getByDate(parseYMD(2035, 3, 7))
    expect(r.refs).toEqual([])
    expect(reflections.Lent).toContain(r.reflection)
  })
})

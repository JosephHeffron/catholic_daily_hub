import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { parseYMD } from '@/lib/utils/date'
import { isChallengePage, parseReadingsPage, usccbReadingsUrl } from '@/lib/utils/usccb'
import reflections from '@/data/reflections.json'
import gospelQuestions from '@/data/gospelQuestions.json'
import { gospelQuestionFor, gospelRef } from '@/lib/utils/gospel'
import { gospelReflectionFor } from '@/lib/readings/reflection'
import type { MassReadings } from '@/lib/types'

// Real USCCB pages with the reading texts removed (tests/fixtures/usccb).
const fixture = (name: string) =>
  fs.readFileSync(path.join(import.meta.dirname, '../fixtures/usccb', `${name}.html`), 'utf8')
const CHALLENGE =
  '<!DOCTYPE html><html><head><title>Checking connection</title></head><body>Please wait…</body></html>'

const html = (body: string, status = 200) =>
  new Response(body, { status, headers: { 'content-type': 'text/html' } })

describe('USCCB readings page parser', () => {
  it('builds the page URL for a date', () => {
    expect(usccbReadingsUrl('https://bible.usccb.org', parseYMD(2026, 12, 17))).toBe(
      'https://bible.usccb.org/bible/readings/121726.cfm',
    )
    expect(usccbReadingsUrl('https://bible.usccb.org/', parseYMD(2027, 1, 5))).toBe(
      'https://bible.usccb.org/bible/readings/010527.cfm',
    )
  })

  it('reads a weekday: title, lectionary number and citations', () => {
    const p = parseReadingsPage(fixture('121726'))!
    expect(p.title).toBe('Thursday of the Third Week of Advent')
    expect(p.lectionary).toBe('193')
    expect(p.refs).toEqual([
      { kind: 'first', label: 'Reading 1', ref: 'Genesis 49:2, 8-10' },
      { kind: 'psalm', label: 'Responsorial Psalm', ref: 'Psalm 72:1-2, 3-4ab, 7-8, 17' },
      { kind: 'gospel', label: 'Gospel', ref: 'Matthew 1:1-17' },
    ])
  })

  it('reads a Sunday with a second reading and an alleluia verse', () => {
    const p = parseReadingsPage(fixture('122026'))!
    expect(p.title).toBe('Fourth Sunday of Advent')
    expect(p.refs.map((r) => [r.kind, r.ref])).toEqual([
      ['first', '2 Samuel 7:1-5, 8b-12, 14a, 16'],
      ['psalm', 'Psalm 89:2-3, 4-5, 27, 29'],
      ['second', 'Romans 16:25-27'],
      ['alleluia', 'Luke 1:38'],
      ['gospel', 'Luke 1:26-38'],
    ])
  })

  it('lists a memorial’s proper readings as an alternative', () => {
    const p = parseReadingsPage(fixture('121426'))!
    expect(p.alternatives).toEqual([
      {
        title: 'Memorial of Saint John of the Cross, Priest and Doctor of the Church',
        link: 'https://bible.usccb.org/bible/readings/1214-memorial-john-cross.cfm',
      },
    ])
  })

  it('keeps "Or" options with the reading they replace', () => {
    const p = parseReadingsPage(fixture('040426'))! // Easter Vigil
    expect(p.refs[0]).toEqual({ kind: 'first', label: 'Reading I', ref: 'Genesis 1:1—2:2' })
    expect(p.refs[1]).toEqual({
      kind: 'first',
      label: 'Reading I',
      ref: 'Genesis 1:1, 26-31a',
      alternative: true,
    })
    expect(p.refs.filter((r) => r.kind === 'reading').map((r) => r.label)).toContain('Epistle')
    expect(p.refs.at(-1)).toEqual({ kind: 'gospel', label: 'Gospel', ref: 'Matthew 28:1-10' })
  })

  it('handles Palm Sunday’s procession Gospel and decodes entities in the title', () => {
    const p = parseReadingsPage(fixture('032926'))!
    expect(p.title).toBe("Palm Sunday of the Lord's Passion")
    expect(p.refs[0]).toMatchObject({
      kind: 'gospel',
      label: 'At the Procession with Palms - Gospel',
      ref: 'Matthew 21:1-11',
    })
    expect(p.refs[1]).toMatchObject({ kind: 'first', ref: 'Isaiah 50:4-7' })
  })

  it('reads Christmas as a list of Masses', () => {
    const p = parseReadingsPage(fixture('122526'))!
    expect(p.refs).toEqual([])
    expect(p.alternatives!.map((a) => a.title)).toEqual([
      'Vigil Mass',
      'Mass during the Night',
      'Mass at Dawn',
      'Mass during the Day',
    ])
  })

  it('rejects the bot check and pages that are not readings pages', () => {
    expect(isChallengePage(CHALLENGE)).toBe(true)
    expect(parseReadingsPage(CHALLENGE)).toBeNull()
    expect(parseReadingsPage('<html><body><h1>Page not found</h1></body></html>')).toBeNull()
  })

  it('never extracts the reading text', () => {
    const p = parseReadingsPage(fixture('121726'))!
    expect(JSON.stringify(p)).not.toMatch(/Reading text removed/)
  })
})

describe('readings adapter', () => {
  beforeEach(() => {
    vi.resetModules()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns citations and a link, never the text', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(html(fixture('121726')))
    const { getByDate } = await import('@/lib/adapters/readings')
    const r = await getByDate(parseYMD(2026, 12, 17))
    expect(String(fetchSpy.mock.calls[0][0])).toBe(
      'https://bible.usccb.org/bible/readings/121726.cfm',
    )
    expect(r).toMatchObject({
      date: '2026-12-17',
      title: 'Thursday of the Third Week of Advent',
      link: 'https://bible.usccb.org/bible/readings/121726.cfm',
      canDisplayFullText: false,
      restricted: true,
    })
    expect(r.refs).toHaveLength(3)
    // Our reflection on the day's Gospel, or the season's when we have not written one.
    const ours = gospelReflectionFor(gospelRef(r)!.ref)
    if (ours) expect(r.reflection).toBe(ours)
    else expect(reflections.Advent).toContain(r.reflection)
  })

  it('takes Christmas citations from the Mass during the Day', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(html(fixture('122526')))
      .mockResolvedValueOnce(html(fixture('122526-Day')))
    const { getByDate } = await import('@/lib/adapters/readings')
    const r = await getByDate(parseYMD(2026, 12, 25))
    expect(String(fetchSpy.mock.calls[1][0])).toBe(
      'https://bible.usccb.org/bible/readings/122526-Day.cfm',
    )
    expect(r.title).toBe('The Nativity of the Lord (Christmas)')
    expect(r.refs.find((x) => x.kind === 'gospel')?.ref).toMatch(/^John 1:1/)
    expect(r.alternatives).toHaveLength(4)
    expect(r.reflection).toBe(gospelReflectionFor(gospelRef(r)!.ref))
  })

  it('retries when USCCB serves its bot check', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(html(CHALLENGE, 403))
      .mockResolvedValueOnce(html(fixture('121726')))
    const { getByDate, setRetryPause } = await import('@/lib/adapters/readings')
    setRetryPause(0)
    const r = await getByDate(parseYMD(2026, 12, 17))
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(r.refs).toHaveLength(3)
  })

  it('uses the saved citations when the bot check keeps coming back', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => html(CHALLENGE, 403))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { getByDate, savedReadingsFor, setRetryPause } = await import('@/lib/adapters/readings')
    setRetryPause(0)
    const r = await getByDate(parseYMD(2026, 12, 25))
    expect(fetchSpy).toHaveBeenCalledTimes(3)
    const saved = savedReadingsFor('2026-12-25')!
    expect(r).toMatchObject({
      title: saved.title,
      refs: saved.refs,
      restricted: true,
      canDisplayFullText: false,
    })
    expect(r.refs.find((x) => x.kind === 'gospel')?.ref).toMatch(/^John 1:1/)
    expect(r.link).toBe('https://bible.usccb.org/bible/readings/122526.cfm')
  })

  it('falls back to the link when the bot check keeps coming back and no citations are saved', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => html(CHALLENGE, 403))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { getByDate, setRetryPause } = await import('@/lib/adapters/readings')
    setRetryPause(0)
    const r = await getByDate(parseYMD(2035, 6, 1))
    expect(r.refs).toEqual([])
    expect(r.link).toBe('https://bible.usccb.org/bible/readings/060135.cfm')
    expect(r.canDisplayFullText).toBe(false)
  })

  it('does not retry an ordinary error page', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => html('<h1>Not found</h1>', 404))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { getByDate } = await import('@/lib/adapters/readings')
    await getByDate(parseYMD(2035, 6, 2))
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('every saved day has citations and no reading text', async () => {
    const saved = (await import('@/data/readings.json')).default as Record<
      string,
      { title?: string; refs: { kind: string; ref: string }[] }
    >
    expect(Object.keys(saved).length).toBeGreaterThan(0)
    for (const [date, entry] of Object.entries(saved)) {
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(entry.refs.length).toBeGreaterThan(0)
      for (const r of entry.refs) expect(r.ref.length).toBeLessThan(120) // a citation, not a passage
    }
  })

  it('falls back to the link when the network fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'))
    const { getByDate } = await import('@/lib/adapters/readings')
    const r = await getByDate(parseYMD(2035, 3, 7))
    expect(r).toMatchObject({
      refs: [],
      restricted: true,
      link: 'https://bible.usccb.org/bible/readings/030735.cfm',
    })
    expect(reflections.Lent).toContain(r.reflection)
  })
})

describe('pray with the Gospel', () => {
  const base = { date: '2027-03-21', reflection: 'r', link: 'l', canDisplayFullText: false }

  it('uses the Gospel of the Mass, not the procession with palms or an alternative', () => {
    const palmSunday = {
      ...base,
      refs: [
        { kind: 'gospel', label: 'At the Procession with Palms - Gospel', ref: 'Mark 11:1-10' },
        { kind: 'first', label: 'At the Mass - Reading I', ref: 'Isaiah 50:4-7' },
        { kind: 'gospel', label: 'Gospel', ref: 'Mark 14:1-15:47' },
        { kind: 'gospel', label: 'Gospel', ref: 'Mark 15:1-39', alternative: true },
      ],
    } as MassReadings
    expect(gospelRef(palmSunday)?.ref).toBe('Mark 14:1-15:47')
    expect(gospelRef({ ...base, refs: [] })).toBeUndefined()
  })

  it('asks one question a day, by season, from our own list', () => {
    for (const season of [
      'Advent',
      'Christmas',
      'Lent',
      'Triduum',
      'Easter',
      'Ordinary Time',
    ] as const) {
      expect(gospelQuestions[season]).toContain(gospelQuestionFor(new Date(2027, 2, 21), season))
    }
    expect(gospelQuestions['Ordinary Time']).toContain(
      gospelQuestionFor(new Date(2027, 2, 21), 'Unknown'),
    )
    const week = Array.from({ length: 6 }, (_, i) =>
      gospelQuestionFor(new Date(2026, 11, 1 + i), 'Advent'),
    )
    expect(new Set(week).size).toBe(6)
  })
})

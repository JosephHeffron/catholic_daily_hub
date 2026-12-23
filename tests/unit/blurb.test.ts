import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { features } from '@/lib/config/features'
import {
  BLURBS_PER_HOUR,
  blurbFor,
  passageText,
  setBlurbClient,
  takeBudget,
  type ParseClient,
} from '@/lib/readings/blurb'
import { withBlurbs } from '@/lib/adapters/readings'
import type { ReadingRef } from '@/lib/types'
import written from '@/data/readingBlurbs.json'

function fakeClient(response: Partial<{ stop_reason: string; parsed_output: unknown }> | Error) {
  const parse = vi.fn(async () => {
    if (response instanceof Error) throw response
    return { stop_reason: 'end_turn', parsed_output: null, ...response }
  })
  return { client: { messages: { parse } } as unknown as ParseClient, parse }
}

afterEach(() => setBlurbClient(undefined))

describe('passageText', () => {
  it('takes the cited verses of the chapter', () => {
    const p = passageText('2 Samuel 7:1-5, 8b-12, 14a, 16')
    expect(p).toMatchObject({ slug: '2-samuel', chapter: 7 })
    expect(p?.verses).toHaveLength(16)
    expect(p?.verses[0]).toMatch(/^And it came to pass when the king sat in his house/)
  })

  it('reads to the end of the chapter when the passage runs into the next', () => {
    const p = passageText('Isaiah 52:13—53:12')
    expect(p).toMatchObject({ slug: 'isaiah', chapter: 52 })
    expect(p?.verses[0]).toMatch(/^Behold, my servant shall understand/)
  })

  it('maps the numbering of Malachi and the Psalms to the Douay–Rheims', () => {
    expect(passageText('Malachi 3:19-20a')).toMatchObject({ chapter: 4 })
    expect(passageText('Malachi 3:19-20a')?.verses).toHaveLength(2)
    const psalm = passageText('Psalm 72:1-2, 12-13, 18-19')
    expect(psalm).toMatchObject({ slug: 'psalms', chapter: 71 })
    expect(psalm?.verses.length).toBeGreaterThan(10)
  })

  it('returns null for an unknown book', () => {
    expect(passageText('Gospel of Thomas 1:1')).toBeNull()
  })
})

describe('blurbFor', () => {
  // Paid AI is off on the site; these tests keep its code working.
  beforeEach(() => {
    features.sources.aiBlurbs = true
  })
  afterEach(() => {
    features.sources.aiBlurbs = false
  })

  it('never asks Claude while aiBlurbs is off, even with a key', async () => {
    features.sources.aiBlurbs = false
    const { client, parse } = fakeClient({ parsed_output: { blurb: 'Not this one, please.' } })
    setBlurbClient(client)
    expect((await blurbFor('Hebrews 1:7-13'))?.source).toBe('challoner')
    expect(parse).not.toHaveBeenCalled()
  })

  it('uses Claude’s summary of the Douay–Rheims passage', async () => {
    const { client, parse } = fakeClient({
      parsed_output: { blurb: 'God promises David  a lasting house.' },
    })
    setBlurbClient(client)
    expect(await blurbFor('2 Samuel 7:1-3')).toEqual({
      text: 'God promises David a lasting house.',
      source: 'ai',
    })
    const req = (parse.mock.calls[0] as unknown[])[0] as {
      model: string
      messages: { content: string }[]
    }
    expect(req.model).toBe('claude-haiku-5-5')
    expect(req.messages[0].content).toContain('Douay-Rheims')
    expect(req.messages[0].content).toContain('And it came to pass when the king sat in his house')
  })

  it('falls back to Challoner’s chapter summary without a key, on a refusal or on an error', async () => {
    const want = {
      source: 'challoner',
      text: expect.stringMatching(/^God spoke of old by the prophets/),
    }
    setBlurbClient(null)
    expect(await blurbFor('Hebrews 1:7-14')).toEqual(want)
    setBlurbClient(fakeClient({ stop_reason: 'refusal' }).client)
    expect(await blurbFor('Hebrews 1:7-14')).toEqual(want)
    setBlurbClient(fakeClient(new Error('overloaded')).client)
    expect(await blurbFor('Hebrews 1:7-14')).toEqual(want)
  })

  it('drops the Latin incipit from a Psalm’s summary', async () => {
    setBlurbClient(null)
    expect((await blurbFor('Psalm 72:1-2, 12-13'))?.text).toMatch(
      /^A prophecy of the coming of Christ/,
    )
  })
})

describe('withBlurbs', () => {
  it('adds blurbs to the readings, the psalm and the Gospel, never the alleluia', async () => {
    setBlurbClient(null)
    const refs: ReadingRef[] = [
      { kind: 'first', label: 'Reading 1', ref: 'Jeremiah 23:5-8' },
      { kind: 'psalm', label: 'Responsorial Psalm', ref: 'Psalm 72:1-2, 12-13, 18-19' },
      { kind: 'second', label: 'Reading 2', ref: 'Romans 16:25-27' },
      { kind: 'alleluia', label: 'Alleluia', ref: 'Luke 1:38' },
      { kind: 'gospel', label: 'Gospel', ref: 'Matthew 1:18-25' },
    ]
    const out = await withBlurbs(refs)
    expect(out.map((r) => Boolean(r.blurb))).toEqual([true, true, true, false, true])
  })
})

describe('our written summaries (data/readingBlurbs.json)', () => {
  const entries = Object.entries(written as Record<string, string>)

  it('are used first, before Claude or Challoner', async () => {
    const { client, parse } = fakeClient({ parsed_output: { blurb: 'Not this one.' } })
    setBlurbClient(client)
    expect(await blurbFor('Luke 1:5-25')).toEqual({
      text: written['Luke 1:5-25' as keyof typeof written],
      source: 'ours',
    })
    expect(parse).not.toHaveBeenCalled()
  })

  it('each names a passage in our Bible and is a short summary', () => {
    expect(entries.length).toBeGreaterThan(90)
    for (const [citation, text] of entries) {
      expect(passageText(citation), citation).not.toBeNull()
      const words = text.split(/\s+/).length
      expect(words, citation).toBeGreaterThanOrEqual(15)
      expect(words, citation).toBeLessThanOrEqual(60)
    }
  })

  it('are in our own words: no run of 8 words copied from the Douay–Rheims passage', () => {
    const norm = (s: string) =>
      s
        .toLowerCase()
        .replace(/[^a-z ]+/g, ' ')
        .split(/\s+/)
        .filter(Boolean)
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
})

describe('the hourly blurb budget', () => {
  it('lets exactly the hourly cap through when calls arrive together', async () => {
    const hour = new Date('2032-03-03T11:10:00Z')
    const results = await Promise.all(
      Array.from({ length: BLURBS_PER_HOUR + 20 }, () => takeBudget(hour)),
    )
    expect(results.filter(Boolean)).toHaveLength(BLURBS_PER_HOUR)
  })
})

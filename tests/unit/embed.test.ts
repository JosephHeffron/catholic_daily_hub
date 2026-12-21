import { describe, expect, it, vi, afterEach } from 'vitest'
import {
  EMBED_TILES,
  embedHtml,
  embedSnippet,
  escapeHtml,
  parseEmbedOptions,
  type EmbedData,
} from '@/lib/embed/today'
import { copyText } from '@/lib/clipboard'

const data: EmbedData = {
  dateLabel: 'Friday, December 18, 2026',
  liturgical: {
    season: 'Advent',
    color: 'violet',
    celebrations: [{ title: 'Friday of the Third Week of Advent' }],
  },
  saint: 'Saint <Flannán>',
  gospel: 'Matthew 1:18-25',
  readingsLink: 'https://bible.usccb.org/bible/readings/121826.cfm',
  question: 'Who in today’s Gospel is waiting, & for what?',
  base: 'https://catholicdailyhub.vercel.app',
}

describe('parseEmbedOptions', () => {
  it('defaults to every tile and the visitor’s scheme', () => {
    expect(parseEmbedOptions(new URLSearchParams(''))).toEqual({
      tiles: [...EMBED_TILES],
      theme: 'auto',
    })
  })
  it('keeps only known tiles, in our order, once each', () => {
    const o = parseEmbedOptions(new URLSearchParams('tiles=quiz, SAINT,bogus,quiz&theme=dark'))
    expect(o).toEqual({ tiles: ['saint', 'quiz'], theme: 'dark' })
  })
  it('ignores an unknown theme and an empty tile list', () => {
    expect(parseEmbedOptions(new URLSearchParams('tiles=,,x&theme=purple'))).toEqual({
      tiles: [...EMBED_TILES],
      theme: 'auto',
    })
  })
})

describe('embedHtml', () => {
  const all = embedHtml(data, { tiles: [...EMBED_TILES], theme: 'auto' })

  it('escapes every value', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
    )
    expect(all).toContain('Saint &lt;Flannán&gt;')
    expect(all).toContain('&amp; for what?')
    expect(all).not.toContain('<Flannán>')
  })

  it('has no script, and every link opens outside the frame', () => {
    expect(all).not.toMatch(/<script/i)
    const anchors = all.match(/<a [^>]*>/g) ?? []
    expect(anchors.length).toBeGreaterThanOrEqual(3)
    for (const a of anchors) expect(a).toContain('target="_blank"')
  })

  it('links the readings at USCCB and the quiz, and copies no reading text', () => {
    expect(all).toContain('https://bible.usccb.org/bible/readings/121826.cfm')
    expect(all).toContain('https://catholicdailyhub.vercel.app/quiz')
    expect(all).toContain('Matthew 1:18-25')
    expect(all).toContain('lang="en"')
  })

  it('shows only the tiles asked for', () => {
    const quizOnly = embedHtml(data, { tiles: ['quiz'], theme: 'light' })
    expect(quizOnly).toContain('Take today’s quiz')
    expect(quizOnly).not.toContain('Saint of the day')
    expect(quizOnly).not.toContain('Friday of the Third Week')
    expect(quizOnly).not.toContain('prefers-color-scheme')
  })

  it('leaves out the saint when there is none, or it is the day itself', () => {
    expect(
      embedHtml({ ...data, saint: undefined }, { tiles: ['saint'], theme: 'auto' }),
    ).not.toContain('Saint of the day')
    expect(
      embedHtml(
        { ...data, saint: 'Friday of the Third Week of Advent' },
        { tiles: ['saint'], theme: 'auto' },
      ),
    ).not.toContain('Saint of the day')
  })
})

describe('embedSnippet', () => {
  it('is a plain iframe to /embed/today, with options only when they differ', () => {
    const s = embedSnippet(data.base, { tiles: [...EMBED_TILES], theme: 'auto' })
    expect(s).toMatch(
      /^<iframe src="https:\/\/catholicdailyhub\.vercel\.app\/embed\/today" title="[^"]+"/,
    )
    const t = embedSnippet(data.base, { tiles: ['saint', 'quiz'], theme: 'dark' })
    expect(t).toContain('/embed/today?tiles=saint%2Cquiz&theme=dark')
  })
})

describe('copyText', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('uses the Clipboard API when there is one', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    expect(await copyText('hi')).toBe(true)
    expect(writeText).toHaveBeenCalledWith('hi')
  })
  it('falls back to execCommand', async () => {
    vi.stubGlobal('navigator', {})
    document.execCommand = vi.fn().mockReturnValue(true)
    expect(await copyText('hi')).toBe(true)
  })
})

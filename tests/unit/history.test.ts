import { describe, it, expect } from 'vitest'
import { getByDate as getHistory } from '@/lib/adapters/history'
import { getByDate as getQuote } from '@/lib/adapters/quote'
import { getByDate as getCatechism } from '@/lib/adapters/catechism'
import { historyForDate, historyLabel, monthDay, HISTORY_WINDOW_DAYS } from '@/lib/utils/history'
import { pickForDate } from '@/lib/utils/daily'
import { addDays, dayNumber } from '@/lib/utils/date'
import { firstSentence } from '@/lib/utils/text'
import history from '@/data/history.json'
import quotes from '@/data/quotes.json'
import catechism from '@/data/catechism.json'
import type { HistoryEvent } from '@/lib/types'

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day)

/** Months whose every day has an entry of its own (Feb 29 may borrow from a nearby date). */
const HISTORY_COVERED_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

const sample: HistoryEvent[] = [
  { date: '12-08', year: 1965, text: 'Council closes.' },
  { date: '12-08', year: 1854, text: 'Dogma defined.' },
  { date: '12-13', year: 1545, text: 'Trent opens.' },
  { date: '01-01', year: 1968, text: 'Day of Peace.' },
  { date: '02-29', year: 1600, text: 'Leap day.' },
]

describe('historyForDate', () => {
  it('returns every entry on the month and day, oldest first', () => {
    expect(historyForDate(d(2026, 12, 8), sample).map((e) => e.year)).toEqual([1854, 1965])
  })

  it('falls back to the nearest date within a week', () => {
    expect(historyForDate(d(2026, 12, 11), sample).map((e) => e.date)).toEqual(['12-13'])
    expect(historyForDate(d(2026, 12, 9), sample).map((e) => e.date)).toEqual(['12-08', '12-08'])
  })

  it('prefers the later date on a tie', () => {
    const tie: HistoryEvent[] = [
      { date: '06-01', year: 1, text: 'a' },
      { date: '06-05', year: 2, text: 'b' },
    ]
    expect(historyForDate(d(2026, 6, 3), tie).map((e) => e.date)).toEqual(['06-05'])
  })

  it('looks across the year end', () => {
    expect(historyForDate(d(2026, 12, 29), sample).map((e) => e.date)).toEqual(['01-01'])
    expect(historyForDate(d(2027, 1, 3), sample).map((e) => e.date)).toEqual(['01-01'])
  })

  it('returns nothing when no entry is within a week', () => {
    expect(historyForDate(d(2026, 7, 1), sample)).toEqual([])
    expect(historyForDate(d(2026, 12, 8 + HISTORY_WINDOW_DAYS + 6), sample)).toEqual([])
  })

  it('matches Feb 29 only in a leap year', () => {
    expect(historyForDate(d(2028, 2, 29), sample).map((e) => e.year)).toEqual([1600])
    expect(historyForDate(d(2027, 2, 28), sample)).toEqual([])
  })

  it('labels entries from another date with their month and day', () => {
    expect(historyLabel(sample[0], d(2026, 12, 8))).toBe('1965')
    expect(historyLabel(sample[2], d(2026, 12, 11))).toBe('Dec 13, 1545')
    expect(monthDay(d(2026, 1, 5))).toBe('01-05')
  })
})

describe('data/history.json', () => {
  it('has well-formed, real dates and https links', () => {
    for (const e of history) {
      expect(e.date).toMatch(/^\d{2}-\d{2}$/)
      const [m, day] = e.date.split('-').map(Number)
      const leap = d(2028, m, day)
      expect(leap.getMonth()).toBe(m - 1)
      expect(e.year).toBeGreaterThan(0)
      expect(e.year).toBeLessThanOrEqual(new Date().getFullYear())
      expect(e.text.length).toBeGreaterThan(10)
      if ('link' in e && e.link) expect(e.link).toMatch(/^https:\/\//)
    }
  })

  it('has no duplicate entries', () => {
    const keys = history.map((e) => `${e.date}|${e.year}|${e.text}`)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('has an entry of its own on every day of the covered months, each one short, with any link to Wikipedia', () => {
    const missing: string[] = []
    for (let i = 0; i < 365; i++) {
      const day = addDays(d(2027, 1, 1), i)
      if (!HISTORY_COVERED_MONTHS.includes(day.getMonth() + 1)) continue
      if (!history.some((e) => e.date === monthDay(day))) missing.push(monthDay(day))
    }
    expect(missing).toEqual([])
    for (const e of history) {
      expect(e.text.split(/\s+/).length, e.text).toBeLessThanOrEqual(30)
      if (e.link) expect(e.link, e.text).toMatch(/^https:\/\/en\.wikipedia\.org\/wiki\//)
    }
  })

  it('has something to show on most days of the year', () => {
    let shown = 0
    for (let i = 0; i < 365; i++)
      if (historyForDate(addDays(d(2027, 1, 1), i), history).length > 0) shown++
    expect(shown).toBeGreaterThan(300)
  })
})

describe('daily rotation', () => {
  it('cycles through every item before repeating, across a year end', () => {
    const items = ['a', 'b', 'c', 'd', 'e']
    const start = d(2026, 12, 29)
    const picked = Array.from({ length: items.length }, (_, i) =>
      pickForDate(items, addDays(start, i)),
    )
    expect(new Set(picked).size).toBe(items.length)
    expect(pickForDate(items, addDays(start, items.length))).toBe(picked[0])
  })

  it('is stable for a date and rejects an empty list', () => {
    expect(pickForDate([1, 2, 3], d(2026, 12, 17))).toBe(pickForDate([1, 2, 3], d(2026, 12, 17)))
    expect(() => pickForDate([], d(2026, 12, 17))).toThrow()
    expect(dayNumber(d(1970, 1, 2))).toBe(1)
  })
})

describe('history, quote and catechism adapters', () => {
  it('history returns the dated entries for the day', async () => {
    const events = await getHistory(d(2026, 10, 11))
    expect(events.map((e) => e.year)).toEqual([1962, 1992])
    expect(events.every((e) => e.date === '10-11')).toBe(true)
  })

  it('quote and catechism change from day to day', async () => {
    const a = await getQuote(d(2026, 12, 17))
    const b = await getQuote(d(2026, 12, 18))
    expect(a).not.toEqual(b)
    const c1 = await getCatechism(d(2026, 12, 17))
    const c2 = await getCatechism(d(2026, 12, 18))
    expect(c1.paragraph).not.toBe(c2.paragraph)
    expect(c1.number).toMatch(/^\d+$/)
  })

  it('every quote has an author and every catechism entry a real paragraph number', () => {
    expect(quotes.length).toBeGreaterThanOrEqual(30)
    for (const q of quotes) {
      expect(q.text.length).toBeGreaterThan(5)
      expect(q.author.length).toBeGreaterThan(2)
    }
    expect(catechism.length).toBeGreaterThanOrEqual(30)
    const numbers = catechism.map((c) => Number(c.number))
    expect(new Set(numbers).size).toBe(numbers.length)
    for (const n of numbers) expect(n >= 1 && n <= 2865).toBe(true)
  })
})

describe('firstSentence', () => {
  it('stops at the first sentence, not at an abbreviation', () => {
    expect(firstSentence('St. Lucy was a martyr. She died in 304.')).toBe('St. Lucy was a martyr.')
    expect(firstSentence('Born c. 1225 in Italy. He taught.')).toBe('Born c. 1225 in Italy.')
    expect(firstSentence('Pope John Paul II met him. Later.')).toBe('Pope John Paul II met him.')
    expect(firstSentence('No full stop here')).toBe('No full stop here')
  })

  it('cuts a long sentence at a word', () => {
    const out = firstSentence('word '.repeat(60), 40)
    expect(out.length).toBeLessThanOrEqual(40)
    expect(out.endsWith('word…')).toBe(true)
  })
})

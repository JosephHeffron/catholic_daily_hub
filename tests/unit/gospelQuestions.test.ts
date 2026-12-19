import { describe, it, expect } from 'vitest'
import written from '@/data/gospelDayQuestions.json'
import questions from '@/data/gospelQuestions.json'
import saved from '@/data/readings.json'
import { gospelQuestionFor, gospelRef } from '@/lib/utils/gospel'
import { passageText } from '@/lib/readings/blurb'
import { liturgicalSeasonForDate } from '@/lib/utils/seasons'
import { parseISODate, parseYMD } from '@/lib/utils/date'

const entries = Object.entries(written as Record<string, string>).filter(([k]) => k !== '_note')
const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]+/g, ' ').split(/\s+/).filter(Boolean)

/** Seasons whose every day already has a question of its own; Ordinary Time has them on Sundays and solemnities so far. */
const COVERED_SEASONS = ['Advent', 'Christmas', 'Lent', 'Triduum', 'Easter']

describe('our question for each Gospel (data/gospelDayQuestions.json)', () => {
  it('each is a question on a passage in our Bible, in 6–30 words', () => {
    expect(entries.length).toBeGreaterThanOrEqual(178)
    for (const [citation, q] of entries) {
      expect(passageText(citation), citation).not.toBeNull()
      const words = q.split(/\s+/).length
      expect(words, citation).toBeGreaterThanOrEqual(6)
      expect(words, citation).toBeLessThanOrEqual(30)
      expect(q.endsWith('?'), citation).toBe(true)
    }
  })

  it('are in our own words: no run of 8 words copied from the Douay–Rheims passage', () => {
    const copied: string[] = []
    for (const [citation, q] of entries) {
      const source = ` ${norm(passageText(citation)!.verses.join(' ')).join(' ')} `
      const w = norm(q)
      for (let i = 0; i + 8 <= w.length; i++) {
        const run = w.slice(i, i + 8).join(' ')
        if (source.includes(` ${run} `)) copied.push(`${citation}: "${run}"`)
      }
    }
    expect(copied).toEqual([])
  })

  it('cover the Gospel of every day in the saved table outside Ordinary Time', () => {
    const missing: string[] = []
    for (const [date, entry] of Object.entries(saved as Record<string, { refs: { kind: string; ref: string }[] }>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
      const d = parseISODate(date)!
      if (!COVERED_SEASONS.includes(liturgicalSeasonForDate(d).season)) continue
      const gospel = gospelRef(entry as never)
      if (gospel && !Object.hasOwn(written, gospel.ref)) missing.push(`${date} ${gospel.ref}`)
    }
    expect(missing).toEqual([])
  })
})

describe('gospelQuestionFor', () => {
  const easter = parseYMD(2027, 3, 28)

  it('uses our question for the day’s Gospel', () => {
    expect(gospelQuestionFor(easter, 'Easter', 'John 20:1-9')).toBe((written as Record<string, string>)['John 20:1-9'])
  })

  it('falls back to the season’s questions without a Gospel we have written on', () => {
    for (const citation of [undefined, 'John 21:25', '_note', 'constructor']) {
      expect(questions.Easter).toContain(gospelQuestionFor(easter, 'Easter', citation))
    }
  })
})

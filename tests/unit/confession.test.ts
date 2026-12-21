import { describe, expect, it } from 'vitest'
import { COMMANDMENTS, CONFESSION_INTRO, CONFESSION_STEPS, PRECEPTS } from '@/lib/utils/confession'

describe('confession guide', () => {
  it('examines conscience by all ten commandments, in order', () => {
    expect(COMMANDMENTS.map((c) => c.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    for (const c of COMMANDMENTS) {
      expect(c.text.length).toBeGreaterThan(10)
      expect(c.questions.length).toBeGreaterThanOrEqual(3)
      for (const q of c.questions) expect(q).toMatch(/\?$/)
    }
    expect(PRECEPTS.questions.length).toBeGreaterThan(0)
    expect(CONFESSION_INTRO.length).toBeGreaterThan(50)
  })

  it('walks through the rite and takes the Act of Contrition from the prayers', () => {
    expect(CONFESSION_STEPS.length).toBeGreaterThanOrEqual(6)
    expect(CONFESSION_STEPS[0].title).toBe('Prepare')
    const contrition = CONFESSION_STEPS.find((s) => s.prayer)
    expect(contrition?.prayer?.title).toBe('Act of Contrition')
    expect(contrition?.prayer?.text).toMatch(/^O my God, I am heartily sorry/)
  })

  it('never quotes the priest’s formula of absolution', () => {
    const all = JSON.stringify(CONFESSION_STEPS)
    expect(all).not.toMatch(/God, the Father of mercies/i)
    expect(all).not.toMatch(/I absolve you/i)
  })
})

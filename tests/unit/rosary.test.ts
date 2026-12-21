import { describe, it, expect } from 'vitest'
import {
  ROSARY_PRAYERS,
  ROSARY_SETS,
  rosarySetForDate,
  rosarySetFromSlug,
  rosarySteps,
} from '@/lib/utils/rosary'

function d(y: number, m: number, day: number) {
  return new Date(y, m - 1, day)
}

describe('rosarySetForDate', () => {
  it('maps weekdays to correct sets', () => {
    expect(rosarySetForDate(d(2025, 10, 20))).toBe('Joyful') // Monday
    expect(rosarySetForDate(d(2025, 10, 21))).toBe('Sorrowful') // Tuesday
    expect(rosarySetForDate(d(2025, 10, 22))).toBe('Glorious') // Wednesday
    expect(rosarySetForDate(d(2025, 10, 23))).toBe('Luminous') // Thursday
    expect(rosarySetForDate(d(2025, 10, 24))).toBe('Sorrowful') // Friday
    expect(rosarySetForDate(d(2025, 10, 25))).toBe('Joyful') // Saturday
    expect(rosarySetForDate(d(2025, 10, 19))).toBe('Glorious') // Sunday
  })
})

describe('rosary step-through', () => {
  it('has the opening, five decades and the closing', () => {
    const steps = rosarySteps('Sorrowful')
    expect(steps.map((s) => s.id)).toEqual([
      'opening',
      'decade-1',
      'decade-2',
      'decade-3',
      'decade-4',
      'decade-5',
      'closing',
    ])
    expect(steps[1].title).toBe('First Sorrowful Mystery: The Agony in the Garden')
    expect(steps[5].mystery?.fruit).toBe('Perseverance')
    expect(steps.reduce((n, s) => n + s.beads, 0)).toBe(53)
  })

  it('prays each decade in order, and opens and closes with the Sign of the Cross', () => {
    const steps = rosarySteps('Luminous')
    expect(steps[0].prayers.map((p) => p.id)).toEqual([
      'sign-of-the-cross',
      'apostles-creed',
      'our-father',
      'hail-mary',
      'glory-be',
    ])
    for (const s of steps.slice(1, 6))
      expect(s.prayers.map((p) => p.id)).toEqual([
        'our-father',
        'hail-mary',
        'glory-be',
        'fatima-prayer',
      ])
    expect(steps[6].prayers.map((p) => p.id)).toEqual([
      'hail-holy-queen',
      'rosary-closing-prayer',
      'sign-of-the-cross',
    ])
  })

  it('uses the traditional public-domain wording', () => {
    expect(ROSARY_PRAYERS.hailMary.text).toMatch(
      /^Hail Mary, full of grace, the Lord is with thee\./,
    )
    expect(ROSARY_PRAYERS.ourFather.text).toContain('who art in heaven')
    expect(Object.values(ROSARY_PRAYERS).every((p) => p.text.length > 20 && p.title && p.id)).toBe(
      true,
    )
  })

  it('reads a set from its URL slug', () => {
    expect(ROSARY_SETS.map((s) => rosarySetFromSlug(s.toLowerCase()))).toEqual(ROSARY_SETS)
    expect(rosarySetFromSlug('Joyful')).toBeNull()
    expect(rosarySetFromSlug('sad')).toBeNull()
  })
})

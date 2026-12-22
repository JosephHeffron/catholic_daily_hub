import { describe, it, expect } from 'vitest'
import { nextConfession, nextHolyDay, nextMass } from '@/lib/parishes/next'
import type { ParishSchedule } from '@/lib/parishes/schema'

const schedule: ParishSchedule = {
  masses: [
    { day: 'Sunday', time: '08:00', vigil: false },
    { day: 'Sunday', time: '13:00', vigil: false, language: 'Spanish' },
    { day: 'Monday', time: '07:00', vigil: false },
    { day: 'Saturday', time: '17:00', vigil: true },
  ],
  confessions: [{ day: 'Saturday', start: '15:30', end: '16:30' }],
  holyDayMasses: [{ time: '19:00' }],
  holyDayNote: 'Vigil Mass the evening before',
  confidence: 'high',
}

// December 2026: Sat 19, Sun 20, Mon 21.
const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m)

describe('nextMass', () => {
  it('finds a Mass later today, marking the vigil', () => {
    const n = nextMass(schedule, at(19, 14))!
    expect(n).toMatchObject({ dayLabel: 'Today', time: '17:00', vigil: true })
    expect(n.when).toEqual(at(19, 17))
  })

  it('counts a Mass starting this minute, then moves on', () => {
    expect(nextMass(schedule, at(19, 17))!.time).toBe('17:00')
    expect(nextMass(schedule, at(19, 17, 1))).toMatchObject({ dayLabel: 'Tomorrow', time: '08:00' })
  })

  it('goes to the next day with Masses and wraps round the week', () => {
    expect(nextMass(schedule, at(20, 14))).toMatchObject({
      dayLabel: 'Tomorrow',
      day: 'Monday',
      time: '07:00',
    })
    expect(nextMass(schedule, at(21, 8))).toMatchObject({ dayLabel: 'Saturday', time: '17:00' })
    expect(nextMass(schedule, at(21, 8))!.when).toEqual(at(26, 17))
  })

  it('finds the same weekday next week when the only Mass has passed', () => {
    const weekly: ParishSchedule = {
      ...schedule,
      masses: [{ day: 'Monday', time: '07:00', vigil: false }],
    }
    expect(nextMass(weekly, at(21, 9))!.when).toEqual(at(28, 7))
  })

  it('is null without Masses', () => {
    expect(nextMass({ ...schedule, masses: [] }, at(19, 14))).toBeNull()
    expect(nextMass(undefined, at(19, 14))).toBeNull()
  })
})

describe('nextConfession', () => {
  it('reports a session in progress', () => {
    expect(nextConfession(schedule, at(19, 16))).toMatchObject({
      dayLabel: 'Today',
      inProgress: true,
      end: '16:30',
    })
  })

  it('reports the next session when none is going on', () => {
    expect(nextConfession(schedule, at(19, 14))).toMatchObject({
      dayLabel: 'Today',
      start: '15:30',
      inProgress: false,
    })
    expect(nextConfession(schedule, at(19, 16, 30))).toMatchObject({
      dayLabel: 'Saturday',
      inProgress: false,
    })
    expect(nextConfession(schedule, at(19, 16, 30))!.when).toEqual(at(26, 15, 30))
  })

  it('is null without confession times', () => {
    expect(nextConfession({ ...schedule, confessions: [] }, at(19, 14))).toBeNull()
  })
})

describe('nextHolyDay', () => {
  const holyDays = [
    { date: '2026-12-08', name: 'The Immaculate Conception', obligation: true },
    { date: '2026-12-25', name: 'The Nativity of the Lord (Christmas)', obligation: true },
    { date: '2027-01-01', name: 'Mary, the Holy Mother of God', obligation: false },
    { date: '2027-05-09', name: 'The Ascension of the Lord', obligation: true },
  ]

  it('skips past days and attaches the parish’s holy-day times', () => {
    expect(nextHolyDay(holyDays, '2026-12-19', schedule)).toMatchObject({
      date: '2026-12-25',
      masses: [{ time: '19:00' }],
      parishNote: 'Vigil Mass the evening before',
    })
  })

  it('counts today and skips days without the obligation', () => {
    expect(nextHolyDay(holyDays, '2026-12-25')!.date).toBe('2026-12-25')
    expect(nextHolyDay(holyDays, '2026-12-26')!.date).toBe('2027-05-09')
    expect(nextHolyDay(holyDays, '2026-12-26')!.masses).toEqual([])
    expect(nextHolyDay(holyDays, '2027-06-01')).toBeNull()
  })
})

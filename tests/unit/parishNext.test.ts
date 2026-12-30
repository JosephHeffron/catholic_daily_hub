import { describe, it, expect } from 'vitest'
import { nextConfession, nextHolyDay, nextMass, ruledOut } from '@/lib/parishes/next'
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

describe('a time held only on some days', () => {
  const on = (year: number, month: number, day: number) => new Date(year, month - 1, day, 9)

  it.each([
    // Thursday, December 31, 2026 is a fifth Thursday; January 7, 2027 is a first one.
    ['first Thursday, healing Mass', on(2026, 12, 31), true],
    ['first Thursday, healing Mass', on(2027, 1, 7), false],
    ['Third Sunday', on(2027, 1, 17), false],
    ['third Sunday', on(2027, 1, 24), true],
    ['1st/3rd/5th of the month', on(2027, 1, 31), false],
    ['1st/3rd/5th of the month', on(2027, 1, 10), true],
    ['2nd and 4th of the month', on(2027, 1, 10), false],
    ['except the first Saturday', on(2027, 1, 2), true],
    ['except the first Saturday', on(2027, 1, 9), false],
    ['July–December', on(2027, 1, 3), true],
    ['July–December', on(2026, 12, 27), false],
    ['September–May', on(2027, 1, 3), false],
    ['September–May', on(2027, 6, 6), true],
    ['odd months', on(2027, 1, 2), false],
    ['odd months', on(2026, 12, 26), true],
    ['even months', on(2026, 12, 26), false],
    ['even months', on(2027, 1, 2), true],
    // Not something a date can settle: the time stays, with its note.
    ['school year', on(2027, 7, 4), false],
    ['before the first Friday', on(2027, 1, 20), false],
    ['6:30 AM on first Fridays, September–May', on(2027, 7, 2), false],
    [undefined, on(2027, 1, 3), false],
  ])('%s on %s: ruled out is %s', (note, when, out) => {
    expect(ruledOut(note, when)).toBe(out)
  })

  it('is passed over for the next one that is held, unless there is no other', () => {
    const monthly = {
      day: 'Thursday',
      time: '19:00',
      vigil: false,
      note: 'first Thursday',
    } as const
    const now = on(2026, 12, 30)
    expect(nextMass({ ...schedule, masses: [monthly, ...schedule.masses] }, now)).toMatchObject({
      day: 'Saturday',
      time: '17:00',
    })
    expect(nextMass({ ...schedule, masses: [monthly] }, now)).toMatchObject({
      note: 'first Thursday',
    })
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

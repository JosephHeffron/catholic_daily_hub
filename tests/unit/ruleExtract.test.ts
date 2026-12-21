import { describe, expect, it } from 'vitest'
import { findDayGroups, findTimes, ruleExtract, to24 } from '@/lib/parishes/ruleExtract'

// Hand-written page texts, not copied from any parish site.
const read = (text: string) => ruleExtract([{ url: 'https://parish.test/', text }])
const masses = (text: string) =>
  read(text)?.masses.map(
    (m) => `${m.vigil ? 'Saturday (vigil)' : m.day} ${m.time}${m.language ? ` ${m.language}` : ''}`,
  )

describe('times', () => {
  it('converts 12-hour times, including noon and midnight', () => {
    expect(to24(7, 30, 'AM')).toBe('07:30')
    expect(to24(12, 0, 'a.m.')).toBe('00:00')
    expect(to24(12, 10, 'PM')).toBe('12:10')
    expect(to24(5, 0, 'p.m.')).toBe('17:00')
    expect(to24(13, 0, 'PM')).toBeNull()
    expect(findTimes('Noon').map((t) => t.time)).toEqual(['12:00'])
    expect(findTimes('7 a.m., 7:30am and 12:10 PM').map((t) => t.time)).toEqual([
      '07:00',
      '07:30',
      '12:10',
    ])
  })

  it('lets a time without AM/PM borrow the next one, and drops it otherwise', () => {
    expect(findTimes('8:00 & 10:30 AM').map((t) => t.time)).toEqual(['08:00', '10:30'])
    expect(findTimes('8:00, 10:30')).toEqual([])
  })

  it('reads ranges', () => {
    expect(findTimes('3:30–4:30 PM')).toMatchObject([{ time: '15:30', endTime: '16:30' }])
    expect(findTimes('11:30 - 12:30 PM')).toMatchObject([{ time: '11:30', endTime: '12:30' }])
    expect(findTimes('9 to 10 a.m.')).toMatchObject([{ time: '09:00', endTime: '10:00' }])
  })
})

describe('days', () => {
  it('spreads ranges and reads lists and abbreviations', () => {
    const days = (s: string) => findDayGroups(s).map((g) => g.days)
    expect(days('Monday–Friday')).toEqual([
      ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    ])
    expect(days('Mon. - Fri.')).toEqual([['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']])
    expect(days('Weekdays')).toEqual([['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']])
    expect(days('Tuesday & Thursday')).toEqual([['Tuesday', 'Thursday']])
    expect(days('Sat 5 PM, Sun 9 AM')).toEqual([['Saturday'], ['Sunday']])
  })
})

describe('ruleExtract', () => {
  it('reads a weekend line with a vigil and a Spanish Mass', () => {
    expect(
      masses(
        'Mass Schedule\nSaturday Vigil: 5:00 PM / Sunday: 8:00 AM, 10:30 AM, 1:00 PM (Español)',
      ),
    ).toEqual(['Sunday 08:00', 'Sunday 10:30', 'Sunday 13:00 Spanish', 'Saturday (vigil) 17:00'])
  })

  it('spreads "Mon–Fri" daily Masses over the weekdays', () => {
    expect(masses('Daily Mass Mon–Fri 7:00 AM')).toEqual([
      'Monday 07:00',
      'Tuesday 07:00',
      'Wednesday 07:00',
      'Thursday 07:00',
      'Friday 07:00',
    ])
  })

  it('reads confession ranges and "by appointment"', () => {
    const s = read('Confessions: Saturday 3:30–4:30 PM or by appointment')
    expect(s?.confessions).toEqual([
      { day: 'Saturday', start: '15:30', end: '16:30', note: undefined },
    ])
    expect(s?.confessionNote).toBe('Also by appointment')
    expect(s?.masses).toEqual([])
  })

  it('reads a table layout with days on one line and times on the next', () => {
    const text =
      'Weekend Masses\nSaturday\n4:30 PM\nSunday\n7:30 AM\n9:30 AM\nNoon\nWeekday Masses\nTuesday & Thursday\n6:30 p.m.'
    expect(masses(text)).toEqual([
      'Sunday 07:30',
      'Sunday 09:30',
      'Sunday 12:00',
      'Tuesday 18:30',
      'Thursday 18:30',
      'Saturday (vigil) 16:30',
    ])
  })

  it('reads holy day times', () => {
    expect(
      read('Holy Days of Obligation: 7:00 AM & 7:00 PM')?.holyDayMasses.map((h) => h.time),
    ).toEqual(['07:00', '19:00'])
  })

  it('ignores one-off dated events and non-Mass times', () => {
    const text = [
      'Mass Times',
      'Sunday 9:00 AM',
      'Christmas Eve Dec 24 4:00 PM',
      'Saturday 12/24 at 10:00 PM',
      'Parish Office: Mon-Fri 9 AM - 5 PM',
      'Rosary before Mass, Sunday 8:30 AM',
    ].join('\n')
    expect(masses(text)).toEqual(['Sunday 09:00'])
  })

  it('needs a section and a day before it counts a time', () => {
    expect(read('Sunday 9:00 AM')).toBeNull() // no word saying it is a Mass
    expect(read('Mass at 9:00 AM')).toBeNull() // no day
  })

  it('finds nothing on a page without a schedule', () => {
    expect(read('Welcome to our parish family!\nCall us at 555-0100.\nFounded 1900.')).toBeNull()
  })

  it('is never high confidence', () => {
    expect(read('Weekend Masses: Sat 5:00 PM, Sun 8:00 AM & 10:30 AM')?.confidence).toBe('medium')
    expect(read('Daily Mass Mon–Fri 7:00 AM')?.confidence).toBe('low')
  })
})

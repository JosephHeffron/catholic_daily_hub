import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { holyDayEveReminder, massReminder, type MassChoice } from '@/lib/reminders/schedule'
import {
  RECHECK_MS,
  useScheduledNotification,
  type ScheduledNotification,
} from '@/lib/reminders/notify'
import { nextOccurrence } from '@/lib/parishes/next'
import { upcomingHolyDays } from '@/lib/utils/holyDays'

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min)

describe('holyDayEveReminder', () => {
  const holyDays = upcomingHolyDays(at(2026, 12, 1), 400)

  it('is 7 PM the evening before the next holy day of obligation', () => {
    const r = holyDayEveReminder(at(2026, 12, 17, 9), holyDays)!
    expect(r.at).toEqual(at(2026, 12, 24, 19))
    expect(r).toMatchObject({
      title: 'Tomorrow is a holy day of obligation',
      body: 'The Nativity of the Lord (Christmas)',
      tag: 'holyday-2026-12-25',
    })
  })

  it('moves on once that evening has come, skipping a Jan 1 without the obligation', () => {
    // Jan 1, 2027 is a Friday, so it is of obligation; check the year turns over correctly.
    expect(holyDayEveReminder(at(2026, 12, 24, 19), holyDays)!.at).toEqual(at(2026, 12, 31, 19))
    // Jan 1, 2028 is a Saturday: not of obligation, so it is skipped.
    const y2028 = upcomingHolyDays(at(2027, 12, 1), 60)
    expect(y2028.find((h) => h.date === '2028-01-01')?.obligation).toBe(false)
    expect(holyDayEveReminder(at(2027, 12, 25, 12), y2028)).toBeNull()
  })

  it('is null when nothing is left', () => {
    expect(holyDayEveReminder(at(2026, 12, 17), [])).toBeNull()
  })
})

describe('massReminder', () => {
  const sunday: MassChoice = { parishId: 'way-202', day: 'Sunday', time: '08:00', vigil: false }

  it('is an hour before the next Sunday Mass', () => {
    const r = massReminder(at(2026, 12, 17, 9), sunday, 'St. Example Church')!
    expect(r.at).toEqual(at(2026, 12, 20, 7))
    expect(r).toMatchObject({ title: 'Mass in an hour', body: 'St. Example Church, 8:00 AM' })
  })

  it('goes to next week once the reminder time has passed', () => {
    expect(massReminder(at(2026, 12, 20, 7), sunday, 'X')!.at).toEqual(at(2026, 12, 27, 7))
    expect(massReminder(at(2026, 12, 20, 6, 59), sunday, 'X')!.at).toEqual(at(2026, 12, 20, 7))
  })

  it('handles a Saturday vigil and a missing choice', () => {
    const vigil: MassChoice = { parishId: 'p', day: 'Saturday', time: '17:00', vigil: true }
    const r = massReminder(at(2026, 12, 17, 9), vigil, 'X')!
    expect(r.at).toEqual(at(2026, 12, 19, 16))
    expect(r.title).toBe('Mass in an hour (vigil)')
    expect(massReminder(at(2026, 12, 17), undefined, 'X')).toBeNull()
  })
})

describe('nextOccurrence', () => {
  it('counts the moment itself and wraps the week', () => {
    expect(nextOccurrence('Sunday', '08:00', at(2026, 12, 20, 8))).toEqual(at(2026, 12, 20, 8))
    expect(nextOccurrence('Sunday', '08:00', at(2026, 12, 20, 8, 1))).toEqual(at(2026, 12, 27, 8))
    expect(nextOccurrence('Saturday', '17:00', at(2026, 12, 20, 8))).toEqual(at(2026, 12, 26, 17))
  })
})

describe('useScheduledNotification', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('fires a far-off reminder once, waking in steps under the setTimeout limit', () => {
    vi.useFakeTimers({ now: at(2026, 11, 1, 9) })
    const shown: string[] = []
    vi.stubGlobal(
      'Notification',
      class {
        constructor(title: string) {
          shown.push(title)
        }
      },
    )
    const target = at(2026, 12, 24, 19) // more than 40 days ahead
    const next = (now: Date): ScheduledNotification | null =>
      now < target ? { at: target, title: 'Holy day', body: '', tag: 'x' } : null
    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout')
    renderHook(() => useScheduledNotification(true, next))
    expect(Math.max(...setTimeoutSpy.mock.calls.map((c) => Number(c[1])))).toBeLessThanOrEqual(
      RECHECK_MS,
    )
    vi.advanceTimersByTime(target.getTime() - Date.now() - 1000)
    expect(shown).toEqual([])
    vi.advanceTimersByTime(RECHECK_MS)
    expect(shown).toEqual(['Holy day'])
    vi.advanceTimersByTime(RECHECK_MS * 4)
    expect(shown).toEqual(['Holy day'])
  })

  it('does nothing while disabled', () => {
    vi.useFakeTimers({ now: at(2026, 12, 24, 18, 59) })
    const shown: string[] = []
    vi.stubGlobal(
      'Notification',
      class {
        constructor(t: string) {
          shown.push(t)
        }
      },
    )
    renderHook(() =>
      useScheduledNotification(false, () => ({
        at: at(2026, 12, 24, 19),
        title: 't',
        body: '',
        tag: 't',
      })),
    )
    vi.advanceTimersByTime(5 * 60_000)
    expect(shown).toEqual([])
  })
})

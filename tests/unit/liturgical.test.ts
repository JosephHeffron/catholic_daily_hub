import { describe, it, expect, vi, afterEach } from 'vitest'
import { parseYMD } from '@/lib/utils/date'
import { liturgicalDayFromCalendar, splitCelebrations } from '@/lib/utils/calendar'

const day = (y: number, m: number, d: number) => liturgicalDayFromCalendar(parseYMD(y, m, d))

describe('liturgical day from the calendar (US)', () => {
  it('Christmas is a white solemnity', () => {
    const l = day(2026, 12, 25)
    expect(l).toMatchObject({
      date: '2026-12-25',
      season: 'Christmas',
      rank: 'solemnity',
      color: 'white',
    })
    expect(l.celebrations[0].title).toBe('Christmas')
    expect(l.week).toBeUndefined()
  })

  it('weeks are numbered within their own season', () => {
    expect(day(2026, 11, 30).week).toBe(1) // Monday after the 1st Sunday of Advent
    expect(day(2026, 11, 28).week).toBe(34) // last Saturday of Ordinary Time
    expect(day(2026, 3, 30).week).toBeUndefined() // Monday of Holy Week
    expect(day(2026, 4, 23).week).toBe(3) // Easter
  })

  it('Ash Wednesday opens Lent in violet', () => {
    const l = day(2026, 2, 18)
    expect(l).toMatchObject({ season: 'Lent', color: 'violet' })
    expect(l.celebrations[0].title).toMatch(/Ash Wednesday/)
  })

  it('Pentecost is red', () => {
    expect(day(2026, 5, 24)).toMatchObject({ season: 'Easter', rank: 'solemnity', color: 'red' })
  })

  it('Immaculate Conception (Dec 8) is a solemnity in Advent', () => {
    const l = day(2026, 12, 8)
    expect(l).toMatchObject({ season: 'Advent', rank: 'solemnity', color: 'white' })
    expect(l.celebrations[0].title).toBe('Immaculate Conception')
  })

  it('a memorial keeps the week of the season', () => {
    const l = day(2026, 12, 14) // Saint John of the Cross, 3rd week of Advent
    expect(l).toMatchObject({ rank: 'memorial', week: 3, cycle: 'Year B' })
  })

  it('a weekday names its week', () => {
    const l = day(2026, 12, 17)
    expect(l).toMatchObject({ season: 'Advent', rank: 'feria', week: 3, color: 'violet' })
    expect(l.celebrations).toEqual([{ title: 'Thursday of the 3rd week of Advent' }])
  })

  it('Gaudete and Laetare Sundays are rose', () => {
    expect(day(2026, 12, 13)).toMatchObject({ rank: 'sunday', color: 'rose' })
    expect(day(2026, 3, 15)).toMatchObject({ rank: 'sunday', color: 'rose' })
  })

  it('Good Friday is in the Triduum, in red', () => {
    expect(day(2026, 4, 3)).toMatchObject({ season: 'Triduum', rank: 'triduum', color: 'red' })
  })

  it('Ascension moves to Sunday in the US', () => {
    expect(day(2026, 5, 17).celebrations[0].title).toBe('Ascension of the Lord')
    expect(day(2026, 5, 14).celebrations[0].title).toMatch(/Matthias/)
  })

  it('a choice of optional memorials is split into separate celebrations', () => {
    expect(splitCelebrations('Saint George, Martyr/Saint Adalbert, Bishop and Martyr')).toEqual([
      'Saint George, Martyr',
      'Saint Adalbert, Bishop and Martyr',
    ])
    expect(
      splitCelebrations('Saint Vincent, Deacon and Martyr Or Saint Marianne Cope, Virgin'),
    ).toHaveLength(2)
    expect(splitCelebrations('Saint Blase, Bishop Martyr and Saint Ansgar, Bishop')).toHaveLength(2)
    expect(splitCelebrations('Saints Peter and Paul, Apostles')).toHaveLength(1)
  })
})

describe('liturgical adapter', () => {
  afterEach(() => {
    vi.doUnmock('@/lib/utils/calendar')
    vi.resetModules()
  })

  it('falls back to the season calculation when the calendar fails', async () => {
    vi.resetModules()
    vi.doMock('@/lib/utils/calendar', () => ({
      liturgicalDayFromCalendar: () => {
        throw new Error('boom')
      },
    }))
    const { getByDate } = await import('@/lib/adapters/liturgical')
    const res = await getByDate(parseYMD(2031, 12, 25))
    expect(res).toMatchObject({ date: '2031-12-25', season: 'Christmas', restricted: true })
  })
})

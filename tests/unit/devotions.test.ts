import { describe, it, expect } from 'vitest'
import { getByDate as getHours } from '@/lib/adapters/hours'
import { getActive } from '@/lib/adapters/novenas'
import { activeNovenas } from '@/lib/utils/novenas'
import { inUniversalisWindow, universalisHourLinks } from '@/lib/utils/hours'
import { prayerForDate, angelusPrayer } from '@/lib/utils/prayers'
import { rosarySetForDate, rosaryForDate } from '@/lib/utils/rosary'
import { nextAngelus } from '@/lib/utils/notifications'
import prayers from '@/data/prayers.json'

const d = (y: number, m: number, day: number, h = 0, min = 0) => new Date(y, m - 1, day, h, min)

describe('Liturgy of the Hours links', () => {
  const today = d(2026, 12, 17)

  it('links every Hour for a date Universalis serves', async () => {
    const h = await getHours(d(2026, 12, 20), today)
    expect(h.restricted).toBe(true)
    expect(h.hours.map((x) => x.link)).toEqual([
      'https://universalis.com/usa/20261220/readings.htm',
      'https://universalis.com/usa/20261220/lauds.htm',
      'https://universalis.com/usa/20261220/sext.htm',
      'https://universalis.com/usa/20261220/vespers.htm',
      'https://universalis.com/usa/20261220/compline.htm',
    ])
    expect(h.link).toBe('https://universalis.com/usa/20261220/lauds.htm')
    expect(h.note).toBeUndefined()
  })

  it('gives a general link and a note outside the week Universalis serves', async () => {
    for (const date of [d(2026, 12, 16), d(2026, 12, 24), d(2027, 1, 15)]) {
      const h = await getHours(date, today)
      expect(h.hours).toEqual([])
      expect(h.link).toBe('https://universalis.com/usa/today.htm')
      expect(h.note).toMatch(/week ahead/)
    }
  })

  it('window runs from today to six days ahead, across a year end', () => {
    const t = d(2026, 12, 28)
    expect(inUniversalisWindow(d(2026, 12, 28), t)).toBe(true)
    expect(inUniversalisWindow(d(2027, 1, 3), t)).toBe(true)
    expect(inUniversalisWindow(d(2027, 1, 4), t)).toBe(false)
    expect(inUniversalisWindow(d(2026, 12, 27), t)).toBe(false)
  })

  it('tolerates a trailing slash on the base URL', () => {
    expect(universalisHourLinks('https://universalis.com/', d(2027, 1, 2))[0].link).toBe(
      'https://universalis.com/usa/20270102/readings.htm',
    )
  })
})

describe('novenas', () => {
  it('counts the Christmas novena from Dec 16', async () => {
    expect(await getActive(d(2026, 12, 16))).toEqual([
      { name: 'Christmas Novena', day: 1, feast: 'Christmas', feastDate: '2026-12-25' },
    ])
    expect(activeNovenas(d(2026, 12, 24))[0].day).toBe(9)
    expect(activeNovenas(d(2026, 12, 25))).toEqual([])
    expect(activeNovenas(d(2026, 12, 15))).toEqual([])
  })

  it('shows overlapping novenas in feast order', () => {
    const names = activeNovenas(d(2026, 12, 5)).map((n) => `${n.name} ${n.day}`)
    expect(names).toEqual([
      'Novena to the Immaculate Conception 7',
      'Novena to Our Lady of Guadalupe 3',
    ])
  })

  it('starts the Divine Mercy novena on Good Friday', () => {
    // Easter 2027 is March 28: Good Friday March 26, Divine Mercy Sunday April 4.
    expect(activeNovenas(d(2027, 3, 26))).toContainEqual({
      name: 'Divine Mercy Novena',
      day: 1,
      feast: 'Divine Mercy Sunday',
      feastDate: '2027-04-04',
    })
    expect(activeNovenas(d(2027, 4, 3)).find((n) => n.name === 'Divine Mercy Novena')?.day).toBe(9)
  })

  it('runs the Pentecost novena from the day after the Ascension', () => {
    // Easter 2026 is April 5: Ascension Thursday May 14, Pentecost May 24.
    expect(activeNovenas(d(2026, 5, 15))).toEqual([
      { name: 'Novena to the Holy Spirit', day: 1, feast: 'Pentecost', feastDate: '2026-05-24' },
    ])
    // Sacred Heart 2026: June 12.
    expect(activeNovenas(d(2026, 6, 11))[0]).toMatchObject({
      name: 'Novena to the Sacred Heart',
      day: 9,
      feastDate: '2026-06-12',
    })
  })

  it('is empty on an ordinary day', () => {
    expect(activeNovenas(d(2026, 2, 2))).toEqual([])
  })
})

describe('prayer of the day', () => {
  it('uses the season’s prayers every other day', () => {
    // Dec 17, 2026 is day 350 (even) of the year: an Advent prayer.
    expect(['alma-redemptoris-mater', 'st-andrew-christmas-novena']).toContain(
      prayerForDate(d(2026, 12, 17), 'Advent').id,
    )
    const general = prayers.daily.filter((p) => !('seasons' in p)).map((p) => p.id)
    expect(general).toContain(prayerForDate(d(2026, 12, 18), 'Advent').id)
  })

  it('uses only Passion prayers in the Triduum and the Regina Caeli in Easter', () => {
    for (let i = 0; i < 3; i++) {
      expect(['we-adore-thee', 'christus-factus-est']).toContain(
        prayerForDate(d(2027, 3, 25 + i), 'Triduum').id,
      )
    }
    expect(prayerForDate(d(2027, 4, 3), 'Easter').id).toBe('regina-caeli-daily') // day 92: a seasonal day
  })

  it('changes from day to day and never returns the seasons field', () => {
    const ids = new Set(
      Array.from({ length: 14 }, (_, i) => prayerForDate(d(2026, 7, 1 + i), 'Ordinary Time').id),
    )
    expect(ids.size).toBeGreaterThan(5)
    expect(prayerForDate(d(2026, 7, 1), 'Ordinary Time')).not.toHaveProperty('seasons')
  })

  it('replaces the Angelus with the Regina Caeli in Eastertide', () => {
    expect(angelusPrayer('Easter').title).toBe('Regina Caeli')
    expect(angelusPrayer('Lent').title).toBe('The Angelus')
  })
})

describe('rosary', () => {
  it('prays the Joyful mysteries on Sundays of Advent and Christmas, the Sorrowful in Lent', () => {
    expect(rosarySetForDate(d(2026, 12, 20), 'Advent')).toBe('Joyful')
    expect(rosarySetForDate(d(2026, 12, 27), 'Christmas')).toBe('Joyful')
    expect(rosarySetForDate(d(2027, 2, 21), 'Lent')).toBe('Sorrowful')
    expect(rosarySetForDate(d(2026, 7, 5), 'Ordinary Time')).toBe('Glorious')
    expect(rosarySetForDate(d(2026, 12, 21), 'Advent')).toBe('Joyful') // Monday: weekly cycle
    expect(rosarySetForDate(d(2026, 12, 22), 'Advent')).toBe('Sorrowful')
  })

  it('prays the Joyful mysteries every day of the Christmas Octave', () => {
    expect(rosarySetForDate(d(2026, 12, 25), 'Christmas')).toBe('Joyful') // a Friday
    expect(rosarySetForDate(d(2026, 12, 29), 'Christmas')).toBe('Joyful') // a Tuesday
    expect(rosarySetForDate(d(2027, 1, 1), 'Christmas')).toBe('Joyful') // a Friday
    expect(rosarySetForDate(d(2027, 1, 5), 'Christmas')).toBe('Sorrowful') // a Tuesday after the Octave
    expect(rosarySetForDate(d(2026, 12, 24), 'Advent')).toBe('Luminous') // Thursday before Christmas
  })

  it('has a meditation, a reference and a fruit for every mystery', () => {
    for (const set of ['Joyful', 'Sorrowful', 'Glorious', 'Luminous'] as const) {
      const day = { Joyful: 1, Sorrowful: 2, Glorious: 3, Luminous: 4 }[set]
      const { items } = rosaryForDate(d(2026, 6, day))
      expect(items).toHaveLength(5)
      for (const m of items) {
        expect(m.meditation.length).toBeGreaterThan(20)
        expect(m.scriptureRef).toBeTruthy()
        expect(m.fruit).toBeTruthy()
      }
    }
  })
})

describe('nextAngelus', () => {
  it('finds the next of 6:00, 12:00 and 18:00', () => {
    expect(nextAngelus(d(2026, 12, 17, 5, 30))).toMatchObject({
      label: '06:00',
      msUntil: 30 * 60_000,
    })
    expect(nextAngelus(d(2026, 12, 17, 6, 0)).label).toBe('12:00')
    expect(nextAngelus(d(2026, 12, 17, 13, 0)).label).toBe('18:00')
    const late = nextAngelus(d(2026, 12, 31, 19, 0))
    expect(late.label).toBe('06:00')
    expect(late.next).toEqual(d(2027, 1, 1, 6, 0))
  })
})

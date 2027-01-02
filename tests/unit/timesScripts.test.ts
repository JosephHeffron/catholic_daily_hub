import { afterEach, describe, expect, it, vi } from 'vitest'
import { confessions, diocese, idFor, masses } from '@/scripts/times/entries'
import { gives, missingTimes, plainText } from '@/scripts/times/find'
import { refuses, rulesOf } from '@/scripts/times/web'
import type { TimesChurch } from '@/lib/parishes/timesTable'

afterEach(() => vi.unstubAllGlobals())

describe('the short form of the times', () => {
  it('reads days, times, languages and notes, in the order of the week', () => {
    expect(masses('Sat 9 4:30p; Sun 8 12p; Mon,Wed 6:15p ~es {first week; not in July}')).toEqual([
      { day: 'Sunday', time: '08:00', vigil: false },
      { day: 'Sunday', time: '12:00', vigil: false },
      ...['Monday', 'Wednesday'].map((day) => ({
        day,
        time: '18:15',
        vigil: false,
        language: 'Spanish',
        note: 'first week; not in July',
      })),
      { day: 'Saturday', time: '09:00', vigil: false },
      { day: 'Saturday', time: '16:30', vigil: true },
    ])
    expect(confessions('Sat 3p-3:45p; Wed 11:30')).toEqual([
      { day: 'Wednesday', start: '11:30' },
      { day: 'Saturday', start: '15:00', end: '15:45' },
    ])
    expect(confessions('Wed 5p-6p {in Spanish}')).toEqual([
      { day: 'Wednesday', start: '17:00', end: '18:00', note: 'in Spanish' },
    ])
    expect(confessions('')).toEqual([])
  })

  it('refuses what it can’t be sure of', () => {
    for (const wrong of ['Sun', 'Sunday 8', 'Sun 8pm', 'Sun 12', 'Sun 25', 'Sun 0', 'Sun 8 ~xx'])
      expect(() => masses(wrong), wrong).toThrow()
    // Its language goes in the note, or it would be lost.
    expect(() => confessions('Wed 5p ~es')).toThrow('{in Spanish}')
  })

  it('lists churches with full addresses for their pages, and says why some have no times', () => {
    const { add, none, done } = diocese('gary', '2027-01-02')
    const site = 'https://stmary.example.org/'
    add('Gary and Hammond', 'St. Mary', 'Gary', '1 Main St, Gary, IN 46402', site, '/mass', 'Sun 8')
    none('Gary and Hammond', 'St. Luke', 'Hobart', '2 Main St, Hobart, IN 46342', site, 'blocked')
    expect(done.churches).toMatchObject([
      { id: 'st-mary-gary', source: `${site}mass`, checked: '2027-01-02', confessions: [] },
      { id: 'st-luke-hobart', noTimes: 'blocked' },
    ])
    expect(idFor('Our Lady of Częstochowa', 'Turners Falls')).toBe(
      'our-lady-of-czestochowa-turners-falls',
    )
    expect(idFor('St. John’s, Marietta', 'Marietta')).toBe('st-johns-marietta')
  })
})

describe('looking for a saved time on its page', () => {
  it('finds it the way people write it', () => {
    for (const [text, time] of [
      ['Mass at 5:00 pm', '17:00'],
      ['Mass at 5 p.m.', '17:00'],
      ['Mass at 5PM', '17:00'],
      ['Saturday 4 & 6 pm', '16:00'],
      ['Confession 3-4 pm', '15:00'],
      ['Sunday 08:30', '08:30'],
      ['Sunday 8.30 am', '08:30'],
      ['Daily at noon', '12:00'],
      ['10am, 12Noon', '12:00'],
    ])
      expect(gives(text, time), text).toBe(true)
  })

  it('doesn’t take another time for it', () => {
    for (const [text, time] of [
      ['Mass at 5 am', '17:00'],
      ['Mass at 5:30 pm', '17:00'],
      ['Mass at 11:00', '01:00'],
      ['Call 555-5000 or visit 5 Main St', '17:00'],
      ['Mass at 18:15', '20:15'],
    ])
      expect(gives(text, time), text).toBe(false)
  })

  it('reads a page’s words, and says which times are gone', () => {
    const page = plainText(
      '<style>.a{top:7:00}</style><button>Sun</button> 8:00&nbsp;AM &ndash; <b>10&#58;30</b>',
    )
    expect(page.trim()).toBe('Sun 8:00 AM - 10:30')
    expect(plainText('8:3<b>0</b> am, 9: 15 and 5:OO PM')).toBe('8:30 am, 9:15 and 5:00 PM')
    const church = {
      masses: masses('Sun 8 10:30; Tue 6p'),
      confessions: confessions('Sat 3p-4p'),
    } as TimesChurch
    expect(missingTimes(church, page, 'Saturday 3-3:45 pm')).toEqual([
      'Tue 18:00',
      'confession Sat 16:00',
    ])
  })

  it('takes “30 minutes before Mass” for the confession times worked out from it', () => {
    const church = {
      masses: masses('Sun 8 10:30'),
      confessions: confessions('Sun 7:30 10-10:15; Sat 3p'),
    } as TimesChurch
    const page = 'Sunday 8 am, 10:30 am. Confession: 30 minutes before each Mass'
    expect(missingTimes(church, page, page)).toEqual(['confession Sat 15:00'])
  })
})

describe('visiting a website', () => {
  const robots = (txt: string) =>
    vi.stubGlobal(
      'fetch',
      async () => new Response(txt, { headers: { 'content-type': 'text/plain' } }),
    )

  it('keeps to its robots.txt, and to the wait it asks for', async () => {
    robots('User-agent: *\nCrawl-delay: 30\nDisallow: /private')
    const rules = await rulesOf('https://a.example.org')
    expect(rules.allows('https://a.example.org/mass')).toBe(true)
    expect(rules.allows('https://a.example.org/private/x')).toBe(false)
    expect(rules.delayMs).toBe(10_000)
  })

  it('stays away where Claude is asked to', async () => {
    robots('User-agent: Claude-User\nDisallow: /')
    const rules = await rulesOf('https://b.example.org')
    expect(rules.allows('https://b.example.org/')).toBe(false)
    expect(rules.delayMs).toBe(1000)
  })

  it('knows a refusal from a page', () => {
    const page = { url: 'https://a.example.org/', html: '<p>Welcome</p>' }
    expect(refuses({ ...page, status: 403 })).toBe(true)
    expect(refuses({ ...page, status: 200, html: '<title>Just a moment...</title>' })).toBe(true)
    expect(refuses({ ...page, status: 200 })).toBe(false)
    expect(refuses({ ...page, status: 404 })).toBe(false)
  })
})

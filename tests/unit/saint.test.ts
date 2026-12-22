import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { parseYMD } from '@/lib/utils/date'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  excerpt,
  isSaintCelebration,
  parseVaticanSaints,
  shortCelebrationName,
  wikipediaCandidates,
} from '@/lib/utils/saints'

function summaryResponse(body: object, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

const johnOfTheCross = {
  type: 'standard',
  title: 'John of the Cross',
  extract:
    'John of the Cross was a Spanish Catholic priest, mystic, and Carmelite friar of converso origin. He is a major figure of the Counter-Reformation in Spain. He is one of the thirty-seven Doctors of the Church.',
  content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/John_of_the_Cross' } },
}

describe('celebration names', () => {
  it('drops the roles the calendar appends', () => {
    expect(shortCelebrationName('Saint John of the Cross, Priest and Doctor')).toBe(
      'Saint John of the Cross',
    )
    expect(shortCelebrationName('Saints Cyril, Monk and Methodius, Bishop')).toBe(
      'Saints Cyril and Methodius',
    )
    expect(shortCelebrationName('Saints Fabian, Pope, and Sebastian, Martyrs')).toBe(
      'Saints Fabian and Sebastian',
    )
    expect(
      shortCelebrationName(
        'Saint Catherine of Siena, Virgin and Doctor of The Church, Patron of Europe',
      ),
    ).toBe('Saint Catherine of Siena')
    expect(shortCelebrationName('The Assumption of the Blessed Virgin Mary')).toBe(
      'Assumption of the Blessed Virgin Mary',
    )
  })

  it('tells saints from feasts', () => {
    expect(isSaintCelebration('Saint Agnes, Virgin and Martyr')).toBe(true)
    expect(isSaintCelebration('Our Lady of Guadalupe')).toBe(true)
    expect(isSaintCelebration('Blessed Junipero Serra, Priest')).toBe(true)
    expect(isSaintCelebration('Immaculate Conception')).toBe(false)
    expect(isSaintCelebration('Christmas')).toBe(false)
  })

  it('tries the full name before the bare name on Wikipedia', () => {
    expect(wikipediaCandidates('Saint Thomas Aquinas, Priest and Doctor')).toEqual([
      'Saint Thomas Aquinas',
      'Thomas Aquinas',
    ])
    expect(wikipediaCandidates('Immaculate Conception')).toEqual(['Immaculate Conception'])
  })

  it('tries the article about the feast first when the plain name is ambiguous', () => {
    expect(wikipediaCandidates('Epiphany')[0]).toBe('Epiphany (holiday)')
    expect(wikipediaCandidates('Corpus Christi')[0]).toBe('Feast of Corpus Christi')
    expect(wikipediaCandidates('All Saints')).toEqual(["All Saints' Day", 'All Saints'])
    expect(wikipediaCandidates('The Assumption of the Blessed Virgin Mary')[0]).toBe(
      'Assumption of Mary',
    )
    expect(wikipediaCandidates('Holy Innocents, Martyrs')[0]).toBe('Massacre of the Innocents')
  })

  it('excerpts whole sentences', () => {
    expect(excerpt(johnOfTheCross.extract, 120)).toBe(
      'John of the Cross was a Spanish Catholic priest, mystic, and Carmelite friar of converso origin.',
    )
  })
})

describe('saint adapter', () => {
  beforeEach(() => {
    vi.resetModules()
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.doUnmock('@/lib/saints/bios')
  })
  // These tests are about the Wikipedia path, used for celebrations we have not written up.
  const withoutOurBios = () => vi.doMock('@/lib/saints/bios', () => ({ saintBioFor: () => null }))

  it('names the saint of the day with an attributed Wikipedia summary and a Catholic source link', async () => {
    withoutOurBios()
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(summaryResponse(johnOfTheCross))
    const { getByDate } = await import('@/lib/adapters/saint')
    const [s] = await getByDate(parseYMD(2026, 12, 14))
    expect(s).toMatchObject({
      name: 'Saint John of the Cross, Priest and Doctor',
      kind: 'saint',
      prayer: 'Saint John of the Cross, pray for us.',
      link: 'https://www.vaticannews.va/en/saints/12/14.html',
      restricted: false,
    })
    expect(s.bio).toMatch(/^John of the Cross was a Spanish Catholic priest/)
    expect(s.attribution).toMatchObject({
      source: 'Wikipedia',
      license: 'CC BY-SA 4.0',
      url: 'https://en.wikipedia.org/wiki/John_of_the_Cross',
    })
    expect(String(fetchSpy.mock.calls[0][0])).toBe(
      'https://en.wikipedia.org/api/rest_v1/page/summary/Saint_John_of_the_Cross',
    )
  })

  it('keeps the saint, without a summary, when Wikipedia is down', async () => {
    withoutOurBios()
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network down'))
    const { getByDate } = await import('@/lib/adapters/saint')
    const [s] = await getByDate(parseYMD(2027, 1, 28)) // Saint Thomas Aquinas
    expect(s.name).toMatch(/^Saint Thomas Aquinas/)
    expect(s.bio).toBe('The Church honors Saint Thomas Aquinas today (memorial).')
    expect(s.attribution).toBeUndefined()
    expect(s.restricted).toBe(false)
  })

  it('rejects disambiguation pages and unrelated namesakes', async () => {
    withoutOurBios()
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        summaryResponse({
          type: 'disambiguation',
          title: 'Saint Agnes',
          extract: 'Saint Agnes may refer to:',
          content_urls: { desktop: { page: 'x' } },
        }),
      )
      .mockResolvedValueOnce(
        summaryResponse({
          type: 'standard',
          title: 'Agnes',
          extract: 'Agnes is a feminine given name.',
          content_urls: { desktop: { page: 'y' } },
        }),
      )
    const { getByDate } = await import('@/lib/adapters/saint')
    const [s] = await getByDate(parseYMD(2026, 1, 21)) // Saint Agnes
    expect(s.attribution).toBeUndefined()
    expect(s.bio).toMatch(/Saint Agnes/)
  })

  it('stops after a rate limit instead of trying more titles', async () => {
    withoutOurBios()
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('too many requests', { status: 429 }))
    const { getByDate } = await import('@/lib/adapters/saint')
    const [s] = await getByDate(parseYMD(2026, 12, 14))
    expect(s.attribution).toBeUndefined()
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('lists each optional memorial when there is a choice', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(summaryResponse({}, 404))
    const { getByDate } = await import('@/lib/adapters/saint')
    const saints = await getByDate(parseYMD(2026, 4, 23)) // Saint George / Saint Adalbert
    expect(saints.map((s) => s.name)).toEqual([
      'Saint George, Martyr',
      'Saint Adalbert, Bishop and Martyr',
    ])
  })

  it('shows "Weekday in <season>" and the saints Vatican News names when no saint is celebrated', async () => {
    const html = readFileSync(
      join(process.cwd(), 'tests/fixtures/vaticannews/saints-1218.html'),
      'utf8',
    )
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(html, { status: 200, headers: { 'content-type': 'text/html' } }),
      )
    const { getByDate } = await import('@/lib/adapters/saint')
    const saints = await getByDate(parseYMD(2026, 12, 18))
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(String(fetchSpy.mock.calls[0][0])).toBe(
      'https://www.vaticannews.va/en/saints/12/18.html',
    )
    expect(saints.map((s) => s.name)).toEqual([
      'Weekday in Advent',
      'St. Malachy, Prophet',
      'St. Gatianus, Bishop of Tours',
    ])
    expect(saints[0]).toMatchObject({
      kind: 'day',
      link: 'https://www.vaticannews.va/en/saints/12/18.html',
    })
    expect(saints[1]).toMatchObject({
      kind: 'saint',
      prayer: 'Saint Malachy, pray for us.',
      link: 'https://www.vaticannews.va/en/saints/12/18.html',
    })
    expect(saints[1].bio).not.toMatch(/\[text removed\]/)
  })

  it('still shows the weekday when Vatican News cannot be read', async () => {
    const { getByDate } = await import('@/lib/adapters/saint')
    const saints = await getByDate(parseYMD(2026, 12, 17))
    expect(saints).toHaveLength(1)
    expect(saints[0]).toMatchObject({
      name: 'Weekday in Advent',
      kind: 'day',
      link: 'https://www.vaticannews.va/en/saints/12/17.html',
    })
  })

  it('reads only the saints’ names from the Vatican News page', () => {
    const html = readFileSync(
      join(process.cwd(), 'tests/fixtures/vaticannews/saints-1218.html'),
      'utf8',
    )
    expect(parseVaticanSaints(html)).toEqual([
      'St. Malachy, Prophet',
      'St. Gatianus, Bishop of Tours',
    ])
    expect(
      parseVaticanSaints(
        '<div class="section__head"><h2>Pope St Miltiades &amp; Bd Gregory</h2></div>',
      ),
    ).toEqual(['Pope St Miltiades & Bd Gregory'])
    expect(parseVaticanSaints('<h2>Menu</h2>')).toEqual([])
  })

  it('a Sunday is the celebration itself', async () => {
    const { getByDate } = await import('@/lib/adapters/saint')
    const [s] = await getByDate(parseYMD(2026, 12, 20))
    expect(s).toMatchObject({ name: '4th Sunday of Advent', kind: 'day' })
  })

  it('a feast of the Lord has no "pray for us"', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(summaryResponse({}, 404))
    const { getByDate } = await import('@/lib/adapters/saint')
    const [s] = await getByDate(parseYMD(2026, 12, 25))
    expect(s).toMatchObject({ name: 'Christmas', kind: 'feast' })
    expect(s.prayer).toBeUndefined()
  })
})

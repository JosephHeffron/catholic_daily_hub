import { describe, expect, it, vi } from 'vitest'
import { isParishId } from '@/lib/parishes/directory'
import { haversineMiles } from '@/lib/parishes/distance'
import { cleanSchedule } from '@/lib/parishes/schema'
import { DAYS } from '@/lib/parishes/days'
import {
  buildTable,
  DIOCESES,
  filterChurches,
  hasOwnSite,
  hasTimesFor,
  isStale,
  REGIONS,
  specialTimes,
  stateOf,
  STATES,
  type TimesChurch,
} from '@/lib/parishes/timesTable'
import areas from '@/data/times/areas.json'
import { allChurches, churchesIn, churchesOf } from '@/lib/parishes/timesData'
import { diocesesNear, fetchDiocese } from '@/lib/parishes/timesLists'

const CHURCHES = await allChurches()

/** Each diocese's churches here are all within so many miles of a central town. */
const AREA: Record<(typeof DIOCESES)[number]['name'], { lat: number; lon: number; miles: number }> =
  {
    // Dayton
    'Archdiocese of Cincinnati': { lat: 39.76, lon: -84.19, miles: 90 },
    // Falmouth
    'Diocese of Covington': { lat: 38.68, lon: -84.33, miles: 60 },
    // Between Bloomington and Columbus; it runs from Fortville to Tell City on the Ohio River.
    'Archdiocese of Indianapolis': { lat: 39.05, lon: -86.1, miles: 90 },
    // It runs from Ada and Bolivar in the north to Portsmouth on the Ohio River.
    'Diocese of Columbus': { lat: 39.96, lon: -83, miles: 100 },
    // Fostoria
    'Diocese of Toledo': { lat: 41.16, lon: -83.42, miles: 75 },
    // Near Akron, halfway between Madison and Loudonville.
    'Diocese of Cleveland': { lat: 41.22, lon: -81.64, miles: 52 },
    // Near Newton Falls; it runs from Conneaut on Lake Erie to East Liverpool on the Ohio River.
    'Diocese of Youngstown': { lat: 41.28, lon: -80.96, miles: 55 },
    // Between Marietta and Caldwell; it runs from Minerva to Ironton along the Ohio River.
    'Diocese of Steubenville': { lat: 39.55, lon: -81.55, miles: 95 },
    // Near Petersburg
    'Diocese of Evansville': { lat: 38.4, lon: -87.2, miles: 55 },
    // Near Columbia City
    'Diocese of Fort Wayne-South Bend': { lat: 41.3, lon: -85.6, miles: 65 },
    // Valparaiso
    'Diocese of Gary': { lat: 41.47, lon: -87.05, miles: 32 },
    // Near Kokomo; it runs from Lake Village by Illinois to Union City by Ohio.
    'Diocese of Lafayette in Indiana': { lat: 40.45, lon: -86.2, miles: 85 },
    // Near Lebanon; it runs from La Grange to Tompkinsville by Tennessee.
    'Archdiocese of Louisville': { lat: 37.55, lon: -85.5, miles: 65 },
    // Near Beattyville; it runs from Frankfort to Jenkins by Virginia.
    'Diocese of Lexington': { lat: 37.6, lon: -83.65, miles: 85 },
    // Near Greenville; it runs from Hickman on the Mississippi River to Irvington.
    'Diocese of Owensboro': { lat: 37.15, lon: -87.7, miles: 95 },
    // Near Buckhannon; it runs from Williamson to Harpers Ferry, and from Chester to Bluefield.
    'Diocese of Wheeling-Charleston': { lat: 38.75, lon: -80.15, miles: 140 },
    // Between Detroit and Troy; it runs from Temperance by Ohio to North Branch and Port Huron.
    'Archdiocese of Detroit': { lat: 42.5, lon: -83.05, miles: 60 },
    // Near Newaygo; it runs from Holland to Irons.
    'Diocese of Grand Rapids': { lat: 43.46, lon: -85.64, miles: 60 },
    // Near Howell; it runs from Hillsdale to Clio and Otisville.
    'Diocese of Lansing': { lat: 42.51, lon: -84.17, miles: 60 },
    // Between Kalamazoo and Paw Paw; it runs from New Buffalo to Hastings and Albion.
    'Diocese of Kalamazoo': { lat: 42.27, lon: -85.76, miles: 65 },
    // Near Bay City; it runs from Clare to Port Sanilac.
    'Diocese of Saginaw': { lat: 43.63, lon: -83.72, miles: 70 },
    // Near Gaylord; it runs from Manistee to Beaver Island and Oscoda.
    'Diocese of Gaylord': { lat: 44.98, lon: -84.81, miles: 95 },
    // Near Munising; it is the whole Upper Peninsula, from Ironwood to Drummond Island.
    'Diocese of Marquette': { lat: 46.29, lon: -86.95, miles: 160 },
    // Pittsburgh
    'Diocese of Pittsburgh': { lat: 40.44, lon: -80, miles: 60 },
    // Near New Alexandria; it runs from Point Marion by West Virginia to Rossiter and Glen Campbell.
    'Diocese of Greensburg': { lat: 40.35, lon: -79.4, miles: 60 },
    // Near Tionesta; it runs from Hermitage by Ohio to Genesee and Coudersport.
    'Diocese of Erie': { lat: 41.5, lon: -79.3, miles: 90 },
    // Near Altoona; it runs from McConnellsburg by Maryland to Renovo.
    'Diocese of Altoona-Johnstown': { lat: 40.55, lon: -78.35, miles: 75 },
    // Near Halifax; it runs from Mercersburg and Quarryville by Maryland to Benton.
    'Diocese of Harrisburg': { lat: 40.46, lon: -77.01, miles: 70 },
    // Near Hamburg; it runs from Tower City to Martins Creek by New Jersey.
    'Diocese of Allentown': { lat: 40.63, lon: -75.87, miles: 45 },
    // Near Dushore; it runs from Westfield to Matamoras by New York and New Jersey.
    'Diocese of Scranton': { lat: 41.45, lon: -76.12, miles: 85 },
    // Near King of Prussia; it runs from Oxford by Maryland to Riegelsville and Morrisville.
    'Archdiocese of Philadelphia': { lat: 40.1, lon: -75.4, miles: 45 },
    // Near Niles; it runs from Antioch by Wisconsin to Chicago Heights.
    'Archdiocese of Chicago': { lat: 41.98, lon: -87.85, miles: 40 },
    // Near Wilmington; it runs from Roselle to Gibson City.
    'Diocese of Joliet': { lat: 41.2, lon: -88.1, miles: 60 },
    // Near Peoria; it runs from Warsaw by Iowa to Danville by Indiana.
    'Diocese of Peoria': { lat: 40.75, lon: -89.6, miles: 120 },
    // Near Pinckneyville; it runs from Lawrenceville by Indiana to Cairo.
    'Diocese of Belleville': { lat: 38.1, lon: -89.2, miles: 100 },
    // Near Dixon; it runs from East Dubuque by Iowa to Aurora.
    'Diocese of Rockford': { lat: 42.05, lon: -89.3, miles: 80 },
    // Near Taylorville; it runs from Quincy by Missouri to Paris by Indiana.
    'Diocese of Springfield in Illinois': { lat: 39.5, lon: -89.5, miles: 115 },
    // Near Slinger; it runs from Ripon to Kenosha and Sheboygan.
    'Archdiocese of Milwaukee': { lat: 43.2, lon: -88.3, miles: 75 },
    // Near Neillsville; it runs from Prairie du Chien to Athens and Prescott.
    'Diocese of La Crosse': { lat: 44.2, lon: -90.7, miles: 125 },
    // Near Shawano; it runs from Oshkosh to Florence and Washington Island.
    'Diocese of Green Bay': { lat: 44.7, lon: -88.2, miles: 90 },
    // Near Sauk City; it runs from Beloit to Glen Haven and Berlin.
    'Diocese of Madison': { lat: 43.2, lon: -89.8, miles: 75 },
    // Near Winter; it runs from Hudson to Superior and Phelps.
    'Diocese of Superior': { lat: 45.8, lon: -91.0, miles: 105 },
    // Near Burnsville; it runs from Le Center to Rush City and Goodhue.
    'Archdiocese of Saint Paul and Minneapolis': { lat: 44.85, lon: -93.3, miles: 70 },
    // Near Austin; it runs from Pipestone to La Crescent.
    'Diocese of Winona-Rochester': { lat: 43.8, lon: -93.7, miles: 140 },
    // Near Redwood Falls; it runs from Graceville to Winsted and North Mankato.
    'Diocese of New Ulm': { lat: 44.7, lon: -95.2, miles: 90 },
    // Near Long Prairie; it runs from Browns Valley to Cambridge and New York Mills.
    'Diocese of Saint Cloud': { lat: 46.0, lon: -95.0, miles: 95 },
    // Near Floodwood; it runs from Pine City to International Falls and Grand Portage.
    'Diocese of Duluth': { lat: 47.2, lon: -92.2, miles: 130 },
    // Near Gonvick; it runs from Barnesville to Lancaster and Baudette.
    'Diocese of Crookston': { lat: 47.8, lon: -95.7, miles: 100 },
    // Near Greenfield; it runs from Carter Lake to Maxwell, Chariton and Hamburg.
    'Diocese of Des Moines': { lat: 41.3, lon: -94.6, miles: 90 },
    // Near Washington; it runs from Knoxville to Camanche and Keokuk.
    'Diocese of Davenport': { lat: 41.3, lon: -91.7, miles: 95 },
    // Near Storm Lake; it runs from Sioux City to Algona, Boone and Larchwood.
    'Diocese of Sioux City': { lat: 42.6, lon: -95.2, miles: 90 },
    // Near Richmond; it runs from Tarkio to Chillicothe and Nevada.
    'Diocese of Kansas City-Saint Joseph': { lat: 39.3, lon: -94.1, miles: 115 },
    // Near De Soto; it runs from Elsberry to Warrenton and Apple Creek.
    'Archdiocese of Saint Louis': { lat: 38.4, lon: -90.6, miles: 75 },
    // Near Columbia; it runs from Unionville to Kahoka, Steelville and Warsaw.
    'Diocese of Jefferson City': { lat: 39.1, lon: -92.1, miles: 115 },
    // Near Mountain Grove; it runs from Noel to Cape Girardeau and Caruthersville.
    'Diocese of Springfield-Cape Girardeau': { lat: 37.1, lon: -92.1, miles: 160 },
    // Near Frederick; it runs from Oakland to Aberdeen and West River.
    'Archdiocese of Baltimore': { lat: 39.4, lon: -77.6, miles: 110 },
    // Near Clinton; it runs from Barnesville to Ridge.
    'Archdiocese of Washington': { lat: 38.75, lon: -76.95, miles: 60 },
    // Near Denton; it runs from Claymont to Ocean City and Pocomoke City.
    'Diocese of Wilmington': { lat: 38.9, lon: -75.7, miles: 75 },
    // Near Arcade; it runs from Clymer to Barker, Holley and Canaseraga.
    'Diocese of Buffalo': { lat: 42.6, lon: -78.7, miles: 75 },
    // Near Penn Yan; it runs from Hilton to Red Creek, Apalachin and Addison.
    'Diocese of Rochester': { lat: 42.65, lon: -77.1, miles: 75 },
  }

/** The dioceses whose own directory we may take times from, and where it is published. */
const DIRECTORY_HOSTS: Partial<Record<(typeof DIOCESES)[number]['name'], string>> = {
  'Diocese of Covington': 'covdio.org',
  'Diocese of Youngstown': 'doy.org',
  'Diocese of Evansville': 'evdiomessage-archive.org',
  'Diocese of Fort Wayne-South Bend': 'diocesefwsb.org',
  'Diocese of Lexington': 'cdlex.org',
  'Diocese of Owensboro': 'owensborodiocese.org',
  'Diocese of Grand Rapids': 'grdiocese.org',
  'Diocese of Saginaw': 'saginaw.org',
  'Diocese of Erie': 'eriercd.org',
  'Archdiocese of Philadelphia': 'archphila.org',
  'Diocese of Green Bay': 'gbdioc.org',
  'Archdiocese of Saint Paul and Minneapolis': 'archspm.org',
  'Diocese of Des Moines': 'dmdiocese.org',
  'Diocese of Jefferson City': 'diojeffcity.org',
  'Archdiocese of Washington': 'adw.org',
}

describe('data/times', () => {
  it('keeps each diocese in its own file, with every state on a page', async () => {
    for (const { slug, regions, state } of DIOCESES) {
      const churches = await churchesOf(slug)
      for (const c of churches) expect(regions, c.id).toContain(c.region)
      expect(
        STATES.map((s) => s.slug),
        slug,
      ).toContain(state)
    }
    expect(new Set(DIOCESES.map((d) => d.slug)).size).toBe(DIOCESES.length)
    let onPages = 0
    for (const { slug } of STATES) {
      const churches = await churchesIn(slug)
      expect(churches.length, slug).toBeGreaterThan(0)
      for (const c of churches) expect(stateOf(c.region), c.id).toBe(slug)
      onPages += churches.length
    }
    expect(onPages).toBe(CHURCHES.length)
  })

  it('has areas.json up to date (node scripts/times/areas.mjs)', async () => {
    expect(Object.keys(areas).sort()).toEqual(DIOCESES.map((d) => d.slug as string).sort())
    for (const { slug } of DIOCESES) {
      const churches = await churchesOf(slug)
      const lats = churches.map((c) => c.lat)
      const lons = churches.map((c) => c.lon)
      expect(areas[slug], slug).toEqual({
        box: [Math.min(...lats), Math.min(...lons), Math.max(...lats), Math.max(...lons)],
        churches: churches.length,
        withTimes: churches.filter((c) => c.masses?.length).length,
      })
    }
  })

  it('gives every church an id, a place in the area and an http(s) website', () => {
    expect(new Set(CHURCHES.map((c) => c.id)).size).toBe(CHURCHES.length)
    for (const c of CHURCHES) {
      expect(c.id, c.name).toMatch(/^[a-z0-9-]+$/)
      expect(c.name && c.town && c.address, c.id).toBeTruthy()
      expect(REGIONS, c.id).toContain(c.region)
      const area = AREA[DIOCESES.find((d) => ([...d.regions] as string[]).includes(c.region))!.name]
      expect(haversineMiles(area, c), c.id).toBeLessThan(area.miles)
      expect(new URL(c.website).protocol, c.id).toMatch(/^https?:$/)
    }
  })

  it('gives each OpenStreetMap id to one church only', () => {
    const ids = CHURCHES.flatMap((c) => c.osm ?? [])
    expect(ids.length).toBeGreaterThan(0)
    for (const id of ids) expect(isParishId(id), id).toBe(true)
    expect(new Set(ids).size).toBe(ids.length)
    expect(CHURCHES.filter((c) => c.osm?.length === 0)).toEqual([])
  })

  it('lists each region under one diocese, and has churches in every region', () => {
    expect(new Set(REGIONS).size).toBe(REGIONS.length)
    for (const r of REGIONS)
      expect(
        CHURCHES.some((c) => c.region === r),
        r,
      ).toBe(true)
  })

  it('tells apart churches with the same name by their town', () => {
    const labels = CHURCHES.map((c) => `${c.name}, ${c.town}`)
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('has times with their source page and date, or else a reason for having none', () => {
    for (const c of CHURCHES) {
      if (c.masses?.length) {
        expect(new URL(c.source!).protocol, c.id).toMatch(/^https?:$/)
        // The times come from the parish's own site or, marked as such, its diocese's directory.
        const host = (u: string) => new URL(u).hostname.replace(/^www\./, '')
        const diocese = DIOCESES.find((d) => ([...d.regions] as string[]).includes(c.region))!.name
        if (c.directory) expect(c.directory, c.id).toContain(diocese)
        expect(host(c.source!), c.id).toBe(c.directory ? DIRECTORY_HOSTS[diocese] : host(c.website))
        if (c.confessionSource) expect(host(c.confessionSource), c.id).toBe(host(c.website))
        expect(c.checked, c.id).toMatch(/^20\d\d-\d\d-\d\d$/)
        expect(c.noTimes, c.id).toBeUndefined()
      } else {
        expect(c.noTimes, c.id).toMatch(/^(blocked|unclear|nosite)$/)
        expect(c.confessions ?? [], c.id).toEqual([])
        expect(c.directory, c.id).toBeUndefined()
      }
    }
  })

  it('has only times the schedule cleaner accepts, none twice, vigils on Saturday afternoon', () => {
    for (const c of CHURCHES) {
      const masses = c.masses ?? []
      const confessions = c.confessions ?? []
      const clean = cleanSchedule({
        masses: masses.map((m) => ({ language: null, note: null, ...m })),
        confessions: confessions.map((x) => ({ end: null, note: null, ...x })),
        confessionNote: null,
        holyDayMasses: [],
        holyDayNote: null,
        adoration: null,
        officeHours: null,
        confidence: 'high',
      })
      const key = (day: string, time: string) => `${day} ${time}`
      const same = (a: string[], b: string[]) => expect([...a].sort(), c.id).toEqual([...b].sort())
      same(
        masses.map((m) => key(m.day, m.time)),
        clean.masses.map((m) => key(m.day, m.time)),
      )
      same(
        confessions.map((x) => key(x.day, x.start)),
        clean.confessions.map((x) => key(x.day, x.start)),
      )
      expect(new Set(masses.map((m) => key(m.day, m.time))).size, c.id).toBe(masses.length)
      for (const m of masses) {
        if (m.vigil) expect(m.day === 'Saturday' && m.time >= '12:00', c.id).toBe(true)
        if (m.day === 'Saturday' && m.time >= '15:00') expect(m.vigil, c.id).toBe(true)
      }
      for (const x of confessions) if (x.end) expect(x.end > x.start, c.id).toBe(true)
    }
  })
})

const church = (id: string, extra: Partial<TimesChurch>): TimesChurch => ({
  id,
  name: `St. ${id}`,
  town: 'Cincinnati',
  region: 'South',
  address: '1 Main St',
  lat: 39.1,
  lon: -84.5,
  website: 'https://example.org/',
  ...extra,
})
const mass = (day: (typeof DAYS)[number], time: string, vigil = false) => ({ day, time, vigil })

const ANN = church('Ann', {
  masses: [mass('Sunday', '09:00'), mass('Saturday', '17:00', true)],
  confessions: [{ day: 'Saturday', start: '16:00', end: '16:30' }],
})
const BEDE = church('Bede', {
  town: 'Dayton',
  region: 'Northeast',
  lat: 39.76,
  lon: -84.19,
  masses: [mass('Sunday', '09:00'), mass('Sunday', '07:30'), mass('Monday', '09:00')],
  confessions: [],
})
const CLARE = church('Clare', { name: 'Sainte Claré', noTimes: 'blocked' })
const ALL = [BEDE, ANN, CLARE]

describe('buildTable', () => {
  it('has a row for each time, earliest first, and the churches under each day by name', () => {
    const rows = buildTable(ALL, 'mass')
    expect(rows.map((r) => r.time)).toEqual(['07:30', '09:00', '17:00'])
    expect(rows[1].cells.Sunday.map((e) => e.church.id)).toEqual(['Ann', 'Bede'])
    expect(rows[1].cells.Monday.map((e) => e.church.id)).toEqual(['Bede'])
    expect(rows[1].cells.Tuesday).toEqual([])
    expect(rows[2].cells.Saturday[0]).toMatchObject({ church: ANN, vigil: true })
    expect(Object.keys(rows[0].cells)).toEqual([...DAYS])
  })

  it('shows confessions by their start, with the end', () => {
    const rows = buildTable(ALL, 'confession')
    expect(rows.map((r) => r.time)).toEqual(['16:00'])
    expect(rows[0].cells.Saturday[0]).toMatchObject({ church: ANN, end: '16:30' })
  })

  it('keeps only the rows of the chosen day', () => {
    expect(buildTable(ALL, 'mass', 'Monday').map((r) => r.time)).toEqual(['09:00'])
    expect(buildTable(ALL, 'mass', 'Friday')).toEqual([])
  })
})

describe('filterChurches', () => {
  const ids = (f: Parameters<typeof filterChurches>[1]) => filterChurches(ALL, f).map((c) => c.id)

  it('filters by region, and by name or town without regard to case, accents or St/Saint', () => {
    expect(ids({})).toHaveLength(3)
    expect(ids({ region: 'Northeast' })).toEqual(['Bede'])
    expect(ids({ query: 'saint ann' })).toEqual(['Ann'])
    expect(ids({ query: 'CLARE' })).toEqual(['Clare'])
    expect(ids({ query: 'dayton' })).toEqual(['Bede'])
    expect(ids({ query: 'nowhere' })).toEqual([])
  })

  it('filters by distance from a place', () => {
    const near = { lat: 39.11, lon: -84.51 }
    expect(ids({ near, miles: 5 })).toEqual(['Ann', 'Clare'])
    expect(ids({ near, miles: 100 })).toHaveLength(3)
    expect(ids({ near })).toHaveLength(3)
  })
})

describe('hasOwnSite', () => {
  it('is false only when the website is the diocese’s directory', () => {
    const directory = 'Diocese of Covington’s 2027 directory'
    const at = (o: Partial<TimesChurch>) => hasOwnSite(church('Site', o))
    const dir = 'https://covdio.org/diocesan-directory/'
    expect(at({})).toBe(true)
    expect(at({ noTimes: 'blocked' })).toBe(true)
    expect(at({ noTimes: 'nosite', website: dir })).toBe(false)
    expect(at({ directory, source: dir })).toBe(true)
    expect(at({ directory, source: dir, website: dir })).toBe(false)
  })
})

describe('hasTimesFor and isStale', () => {
  it('knows which churches the table can’t show', () => {
    expect(ALL.filter((c) => !hasTimesFor(c, 'mass')).map((c) => c.id)).toEqual(['Clare'])
    expect(ALL.filter((c) => !hasTimesFor(c, 'confession')).map((c) => c.id)).toEqual([
      'Bede',
      'Clare',
    ])
  })

  it('calls times old after six months', () => {
    expect(isStale('2026-12-24', '2027-06-24')).toBe(false)
    expect(isStale('2026-12-24', '2027-06-25')).toBe(true)
    expect(isStale('2026-08-31', '2027-02-28')).toBe(false)
    expect(isStale('2026-08-31', '2027-03-04')).toBe(true)
  })
})

describe('specialTimes', () => {
  it('names the season when parishes leave their weekly times', () => {
    for (const d of ['2026-12-24', '2026-12-25', '2026-12-28', '2027-01-01'])
      expect(specialTimes(d), d).toBe('Christmas season')
    // Easter 2027 is March 28.
    for (const d of ['2027-03-25', '2027-03-26', '2027-03-28', '2027-03-29'])
      expect(specialTimes(d), d).toBe('Holy Week and Easter')
  })

  it('names a holy day of obligation, on the day and the day before', () => {
    // 2028: August 15 is a Tuesday, December 8 a Friday.
    for (const d of ['2028-08-14', '2028-08-15'])
      expect(specialTimes(d), d).toBe('The Assumption of the Blessed Virgin Mary')
    expect(specialTimes('2028-12-08')).toMatch(/Immaculate Conception/)
  })

  it('is empty in an ordinary week, on Sundays, and without the obligation', () => {
    for (const d of [
      '2026-12-23',
      '2027-01-02',
      '2027-01-14',
      '2027-03-24',
      '2027-03-30',
      // The Ascension, kept on Sunday in Ohio; the Assumption on a Sunday, then on a Saturday.
      '2027-05-09',
      '2027-08-15',
      '2026-08-15',
      '',
    ])
      expect(specialTimes(d), d).toBeNull()
  })
})

describe('the dioceses near a place', () => {
  const near = (lat: number, lon: number, miles = 25) =>
    diocesesNear({ lat, lon }, miles).map((d) => d.slug)

  it('reaches across state lines, and leaves out the ones far away', () => {
    // Downtown Cincinnati
    expect(near(39.1, -84.512)).toEqual(expect.arrayContaining(['cincinnati', 'covington']))
    expect(near(39.1, -84.512)).toContain('indianapolis')
    expect(near(39.1, -84.512)).not.toContain('cleveland')
    // San Francisco
    expect(near(37.77, -122.42)).toEqual([])
  })

  it('never misses a church within reach', () => {
    for (const from of CHURCHES.filter((_, i) => i % 40 === 0)) {
      const slugs = near(from.lat, from.lon)
      for (const c of CHURCHES)
        if (haversineMiles(from, c) <= 25) {
          const diocese = DIOCESES.find((d) => (d.regions as readonly string[]).includes(c.region))!
          expect(slugs, `${from.id} to ${c.id}`).toContain(diocese.slug)
        }
    }
  })
})

describe('fetching a diocese’s list', () => {
  it('asks once, and again after a failure', async () => {
    const answer = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 500 }))
      .mockImplementation(async () => Response.json({ churches: [CHURCHES[0]] }))
    vi.stubGlobal('fetch', answer)
    await expect(fetchDiocese('gary')).rejects.toThrow('gary')
    expect(await fetchDiocese('gary')).toEqual([CHURCHES[0]])
    expect(await fetchDiocese('gary')).toEqual([CHURCHES[0]])
    expect(answer.mock.calls).toEqual([['/api/parishes/times/gary'], ['/api/parishes/times/gary']])
  })
})

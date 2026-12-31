import { addDays, parseISODate, toISODate } from '@/lib/utils/date'
import { easterSunday } from '@/lib/utils/easter'
import { holyDaysInYear } from '@/lib/utils/holyDays'
import { DAYS } from './days'
import { haversineMiles } from './distance'
import { matchesName } from './listView'
import type { Confession, Mass } from './schema'

// The Mass and confession times table (/parishes/times), built from data/parishTimes.json:
// times read from each parish's own website, or its diocese's directory where that gives none, and
// saved with the page and the date checked.
// Pure, and safe in client components (only types from schema.ts).

export type Day = (typeof DAYS)[number]

/** Each diocese's regions, in the order the filter lists them. Cincinnati's are the archdiocese's own. */
export const DIOCESES = [
  {
    name: 'Archdiocese of Cincinnati',
    regions: ['South', 'Central', 'Southeast', 'Southwest', 'Northeast', 'Northwest'],
  },
  { name: 'Diocese of Covington', regions: ['Northern Kentucky'] },
  {
    name: 'Diocese of Columbus',
    regions: ['Columbus', 'North of Columbus', 'East of Columbus', 'South of Columbus'],
  },
  {
    name: 'Diocese of Toledo',
    regions: ['Toledo', 'West of Toledo', 'Lima and Findlay', 'Sandusky and Mansfield'],
  },
  {
    name: 'Diocese of Cleveland',
    regions: [
      'Cleveland',
      'Cleveland’s eastern suburbs',
      'Cleveland’s western suburbs',
      'Cleveland’s southern suburbs',
      'Akron',
      'Lorain and Elyria',
      'Mentor and Chardon',
      'Medina and Wooster',
    ],
  },
  {
    name: 'Diocese of Youngstown',
    regions: ['Youngstown and Salem', 'Warren and Ashtabula', 'Canton and Kent'],
  },
  {
    name: 'Diocese of Steubenville',
    regions: [
      'Steubenville and Carrollton',
      'St. Clairsville and Cambridge',
      'Marietta and Athens',
    ],
  },
  {
    name: 'Archdiocese of Indianapolis',
    regions: [
      'Southeast Indiana',
      'Indianapolis',
      'Greenwood and Danville',
      'Bloomington and Columbus',
      'New Albany and Madison',
      'Tell City',
      'Terre Haute',
      'Richmond and Connersville',
    ],
  },
  { name: 'Diocese of Evansville', regions: ['Evansville', 'Jasper and Vincennes'] },
  {
    name: 'Diocese of Fort Wayne-South Bend',
    regions: ['Fort Wayne', 'Auburn and Huntington', 'South Bend and Elkhart'],
  },
  { name: 'Diocese of Gary', regions: ['Gary and Hammond', 'Valparaiso and Michigan City'] },
  { name: 'Diocese of Lafayette in Indiana', regions: ['Lafayette and Muncie'] },
  {
    name: 'Archdiocese of Louisville',
    regions: [
      'Louisville',
      'South and west Louisville',
      'Shelbyville and La Grange',
      'Bardstown and Lebanon',
      'Elizabethtown and Glasgow',
    ],
  },
  {
    name: 'Diocese of Lexington',
    regions: ['Lexington and Frankfort', 'Richmond and Somerset', 'Ashland and Pikeville'],
  },
  {
    name: 'Diocese of Owensboro',
    regions: [
      'Owensboro',
      'Henderson and Madisonville',
      'Bowling Green and Leitchfield',
      'Paducah and Hopkinsville',
    ],
  },
  {
    name: 'Diocese of Wheeling-Charleston',
    regions: [
      'Wheeling and Weirton',
      'Clarksburg and Morgantown',
      'Martinsburg and Keyser',
      'Parkersburg and New Martinsville',
      'Charleston and Huntington',
      'Beckley and Bluefield',
    ],
  },
] as const
export type Region = (typeof DIOCESES)[number]['regions'][number]
export const REGIONS: readonly Region[] = DIOCESES.flatMap((d): readonly Region[] => d.regions)

export type TimesChurch = {
  id: string
  name: string
  /** Town or neighbourhood; tells churches of the same name apart. */
  town: string
  region: Region
  address: string
  lat: number
  lon: number
  /**
   * The church on OpenStreetMap, such as "way-123", checked by hand: the parish finder then shows
   * these times. More than one when it is mapped twice.
   */
  osm?: string[]
  website: string
  /** The page the times came from: on the parish's own site, unless `directory` is set. */
  source?: string
  /**
   * The diocese's directory the times came from, when the parish's own site gives none, such as
   * "Diocese of Covington’s 2027 directory". The page then says so.
   */
  directory?: string
  /** The page the confession times came from, when it is another. */
  confessionSource?: string
  /** The day we read it, YYYY-MM-DD. */
  checked?: string
  masses?: Mass[]
  confessions?: Confession[]
  confessionNote?: string
  note?: string
  /**
   * Why there are no times: the site refuses automated visits, states none clearly, or the
   * church has no working site of its own (`website` is then the diocese's directory).
   */
  noTimes?: 'blocked' | 'unclear' | 'nosite'
  /** The times were sent in by a member and approved by the owner; `checked` is that day. */
  sentIn?: boolean
}

/** Approved times that a member sent in (lib/contribute/times.ts). */
export type SentTimes = {
  id: string
  masses: Mass[]
  confessions: Confession[]
  source: string
  /** The day the member read them, YYYY-MM-DD. */
  checked: string
  /** For a church that isn't in data/parishTimes.json. */
  church?: Pick<TimesChurch, 'name' | 'town' | 'region' | 'address' | 'lat' | 'lon' | 'website'>
}

/** False when `website` is only its diocese's directory, for want of a working site of its own. */
export function hasOwnSite(church: TimesChurch): boolean {
  return church.noTimes !== 'nosite' && !(church.directory && church.website === church.source)
}

const sameTimes = (a: (Mass | Confession)[] = [], b: (Mass | Confession)[] = []) => {
  const words = (list: (Mass | Confession)[]) =>
    list
      .map((x) => {
        const language = 'language' in x ? x.language : undefined
        const detail = [language, x.note].filter(Boolean).join(', ')
        return 'time' in x
          ? `${x.day} ${x.time} ${detail}`
          : `${x.day} ${x.start} ${x.end} ${detail}`
      })
      .sort()
      .join('|')
  return words(a) === words(b)
}

/** The church with the times sent in, less our own notes about times they replace. */
function withSentTimes(church: TimesChurch, sent: SentTimes): TimesChurch {
  const {
    note,
    confessionNote,
    confessionSource,
    noTimes: _why,
    directory: _from,
    ...rest
  } = church
  const { masses, confessions, source, checked } = sent
  const sameConfessions = sameTimes(church.confessions, confessions)
  return {
    ...rest,
    website: hasOwnSite(church) ? church.website : source,
    masses,
    confessions,
    source,
    checked,
    ...(note && sameTimes(church.masses, masses) ? { note } : {}),
    ...(sameConfessions && confessionNote ? { confessionNote } : {}),
    ...(sameConfessions && confessionSource ? { confessionSource } : {}),
    sentIn: true,
  }
}

/** Our own list with the times sent in, unless we have read that church's page since. */
export function applySentTimes(churches: TimesChurch[], sent: SentTimes[]): TimesChurch[] {
  if (!sent.length) return churches
  const waiting = new Map(sent.map((s) => [s.id, s]))
  const listed = churches.map((c) => {
    const s = waiting.get(c.id)
    waiting.delete(c.id)
    return s && s.checked >= (c.checked ?? '') ? withSentTimes(c, s) : c
  })
  const added = [...waiting.values()].flatMap(({ church, ...times }) =>
    church ? [{ ...church, ...times, sentIn: true }] : [],
  )
  return [...listed, ...added]
}

export type TimesKind = 'mass' | 'confession'

export type TableEntry = {
  church: TimesChurch
  end?: string
  vigil?: boolean
  language?: string
  note?: string
}
export type TableRow = { time: string; cells: Record<Day, TableEntry[]> }

type Slot = TableEntry & { day: Day; time: string }

function slots(church: TimesChurch, kind: TimesKind): Slot[] {
  return kind === 'mass'
    ? (church.masses ?? []).map((m) => ({ ...m, church }))
    : (church.confessions ?? []).map(({ start, ...c }) => ({ ...c, time: start, church }))
}

export function hasTimesFor(church: TimesChurch, kind: TimesKind): boolean {
  return slots(church, kind).length > 0
}

/** A row for each time, earliest first, with the churches under each day, by name. */
export function buildTable(
  churches: TimesChurch[],
  kind: TimesKind,
  day: Day | 'all' = 'all',
): TableRow[] {
  const rows = new Map<string, TableRow>()
  const byName = [...churches].sort((a, b) => a.name.localeCompare(b.name))
  for (const { day: d, time, ...entry } of byName.flatMap((c) => slots(c, kind))) {
    if (day !== 'all' && d !== day) continue
    let row = rows.get(time)
    if (!row) {
      const cells = Object.fromEntries(DAYS.map((x) => [x, []])) as unknown as TableRow['cells']
      row = { time, cells }
      rows.set(time, row)
    }
    row.cells[d].push(entry)
  }
  return [...rows.values()].sort((a, b) => a.time.localeCompare(b.time))
}

export type TimesFilter = {
  region?: Region | 'all'
  query?: string
  near?: { lat: number; lon: number }
  miles?: number
}

export function filterChurches(
  churches: TimesChurch[],
  { region = 'all', query = '', near, miles }: TimesFilter,
): TimesChurch[] {
  return churches.filter(
    (c) =>
      (region === 'all' || c.region === region) &&
      matchesName({ ...c, aka: [c.town] }, query) &&
      (!near || !miles || haversineMiles(near, c) <= miles),
  )
}

/** More than six months between two YYYY-MM-DD days. */
export function isStale(checked: string, today: string): boolean {
  const [y, m, d] = checked.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + 6, d)).toISOString().slice(0, 10) < today
}

/**
 * Why the weekly times may not apply on `today` (YYYY-MM-DD), or null: December 24 to
 * January 1, Holy Thursday to Easter Monday, and a holy day of obligation or the day before
 * it. A holy day on a Sunday keeps the Sunday times.
 */
export function specialTimes(today: string): string | null {
  const date = parseISODate(today)
  if (!date) return null
  const monthDay = today.slice(5)
  if (monthDay >= '12-24' || monthDay === '01-01') return 'Christmas season'
  const easter = easterSunday(date.getFullYear())
  if (today >= toISODate(addDays(easter, -3)) && today <= toISODate(addDays(easter, 1)))
    return 'Holy Week and Easter'
  const tomorrow = toISODate(addDays(date, 1))
  const holyDay = holyDaysInYear(date.getFullYear()).find(
    (h) =>
      h.obligation &&
      (h.date === today || h.date === tomorrow) &&
      parseISODate(h.date)?.getDay() !== 0,
  )
  return holyDay?.name ?? null
}

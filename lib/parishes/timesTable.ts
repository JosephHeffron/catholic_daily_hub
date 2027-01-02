import { addDays, parseISODate, toISODate } from '@/lib/utils/date'
import { easterSunday } from '@/lib/utils/easter'
import { holyDaysInYear } from '@/lib/utils/holyDays'
import { DAYS } from './days'
import { haversineMiles } from './distance'
import { matchesName } from './listView'
import type { Confession, Mass } from './schema'

// The Mass and confession times tables (/parishes/times/<state>), built from data/times/*.json:
// times read from each parish's own website, or its diocese's directory where that gives none, and
// saved with the page and the date checked.
// Pure, and safe in client components (only types from schema.ts).

export type Day = (typeof DAYS)[number]

/** The states that have a page, /parishes/times/<slug>. */
export const STATES = [
  { slug: 'ohio', name: 'Ohio' },
  { slug: 'indiana', name: 'Indiana' },
  { slug: 'kentucky', name: 'Kentucky' },
  { slug: 'west-virginia', name: 'West Virginia' },
  { slug: 'michigan', name: 'Michigan' },
  { slug: 'pennsylvania', name: 'Pennsylvania' },
  { slug: 'illinois', name: 'Illinois' },
  { slug: 'wisconsin', name: 'Wisconsin' },
  { slug: 'minnesota', name: 'Minnesota' },
  { slug: 'iowa', name: 'Iowa' },
  { slug: 'missouri', name: 'Missouri' },
  { slug: 'maryland', name: 'Maryland' },
  { slug: 'washington-dc', name: 'Washington, DC' },
  { slug: 'delaware', name: 'Delaware' },
  { slug: 'new-york', name: 'New York' },
] as const
export type State = (typeof STATES)[number]
export type StateSlug = State['slug']

/**
 * Each diocese, with the state of its cathedral, whose page lists it, and its regions in the order
 * the filter lists them. `slug` names its file, data/times/<slug>.json. Cincinnati's regions are the
 * archdiocese's own.
 */
export const DIOCESES = [
  {
    name: 'Archdiocese of Cincinnati',
    slug: 'cincinnati',
    state: 'ohio',
    regions: ['South', 'Central', 'Southeast', 'Southwest', 'Northeast', 'Northwest'],
  },
  {
    name: 'Diocese of Covington',
    slug: 'covington',
    state: 'kentucky',
    regions: ['Northern Kentucky'],
  },
  {
    name: 'Diocese of Columbus',
    slug: 'columbus',
    state: 'ohio',
    regions: ['Columbus', 'North of Columbus', 'East of Columbus', 'South of Columbus'],
  },
  {
    name: 'Diocese of Toledo',
    slug: 'toledo',
    state: 'ohio',
    regions: ['Toledo', 'West of Toledo', 'Lima and Findlay', 'Sandusky and Mansfield'],
  },
  {
    name: 'Diocese of Cleveland',
    slug: 'cleveland',
    state: 'ohio',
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
    slug: 'youngstown',
    state: 'ohio',
    regions: ['Youngstown and Salem', 'Warren and Ashtabula', 'Canton and Kent'],
  },
  {
    name: 'Diocese of Steubenville',
    slug: 'steubenville',
    state: 'ohio',
    regions: [
      'Steubenville and Carrollton',
      'St. Clairsville and Cambridge',
      'Marietta and Athens',
    ],
  },
  {
    name: 'Archdiocese of Indianapolis',
    slug: 'indianapolis',
    state: 'indiana',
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
  {
    name: 'Diocese of Evansville',
    slug: 'evansville',
    state: 'indiana',
    regions: ['Evansville', 'Jasper and Vincennes'],
  },
  {
    name: 'Diocese of Fort Wayne-South Bend',
    slug: 'fort-wayne-south-bend',
    state: 'indiana',
    regions: ['Fort Wayne', 'Auburn and Huntington', 'South Bend and Elkhart'],
  },
  {
    name: 'Diocese of Gary',
    slug: 'gary',
    state: 'indiana',
    regions: ['Gary and Hammond', 'Valparaiso and Michigan City'],
  },
  {
    name: 'Diocese of Lafayette in Indiana',
    slug: 'lafayette-in-indiana',
    state: 'indiana',
    regions: ['Lafayette and Muncie'],
  },
  {
    name: 'Archdiocese of Louisville',
    slug: 'louisville',
    state: 'kentucky',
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
    slug: 'lexington',
    state: 'kentucky',
    regions: ['Lexington and Frankfort', 'Richmond and Somerset', 'Ashland and Pikeville'],
  },
  {
    name: 'Diocese of Owensboro',
    slug: 'owensboro',
    state: 'kentucky',
    regions: [
      'Owensboro',
      'Henderson and Madisonville',
      'Bowling Green and Leitchfield',
      'Paducah and Hopkinsville',
    ],
  },
  {
    name: 'Diocese of Wheeling-Charleston',
    slug: 'wheeling-charleston',
    state: 'west-virginia',
    regions: [
      'Wheeling and Weirton',
      'Clarksburg and Morgantown',
      'Martinsburg and Keyser',
      'Parkersburg and New Martinsville',
      'Charleston and Huntington',
      'Beckley and Bluefield',
    ],
  },
  {
    name: 'Archdiocese of Detroit',
    slug: 'detroit',
    state: 'michigan',
    regions: [
      'Detroit',
      'Grosse Pointe and St. Clair Shores',
      'Dearborn and Downriver',
      'Livonia and Canton',
      'Southfield and Royal Oak',
      'Farmington and Novi',
      'Pontiac and Rochester',
      'Warren and Sterling Heights',
      'Shelby Township and Romeo',
      'Port Huron and Lapeer',
      'Monroe County',
    ],
  },
  {
    name: 'Diocese of Grand Rapids',
    slug: 'grand-rapids',
    state: 'michigan',
    regions: [
      'Grand Rapids',
      'Holland and Grand Haven',
      'Muskegon and Ludington',
      'Big Rapids and Ionia',
    ],
  },
  {
    name: 'Diocese of Lansing',
    slug: 'lansing',
    state: 'michigan',
    regions: [
      'Greater Lansing',
      'Flint and Genesee County',
      'Ann Arbor and Livingston County',
      'Jackson, Adrian and Hillsdale',
    ],
  },
  {
    name: 'Diocese of Kalamazoo',
    slug: 'kalamazoo',
    state: 'michigan',
    regions: ['Kalamazoo and Battle Creek', 'St. Joseph and South Haven'],
  },
  {
    name: 'Diocese of Saginaw',
    slug: 'saginaw',
    state: 'michigan',
    regions: ['Saginaw', 'Bay City and Midland', 'Michigan’s Thumb', 'Mount Pleasant and Alma'],
  },
  {
    name: 'Diocese of Gaylord',
    slug: 'gaylord',
    state: 'michigan',
    regions: [
      'Traverse City and Manistee',
      'Gaylord and Petoskey',
      'Alpena and Oscoda',
      'Cadillac and West Branch',
    ],
  },
  {
    name: 'Diocese of Marquette',
    slug: 'marquette',
    state: 'michigan',
    regions: [
      'Marquette and Munising',
      'Sault Ste. Marie and St. Ignace',
      'Escanaba and Iron Mountain',
      'Houghton and Ironwood',
    ],
  },
  {
    name: 'Diocese of Pittsburgh',
    slug: 'pittsburgh',
    state: 'pennsylvania',
    regions: ['Pittsburgh'],
  },
  {
    name: 'Diocese of Greensburg',
    slug: 'greensburg',
    state: 'pennsylvania',
    regions: [
      'Greensburg and Latrobe',
      'New Kensington and Murrysville',
      'Indiana County and Kittanning',
      'Uniontown and Connellsville',
    ],
  },
  {
    name: 'Diocese of Erie',
    slug: 'erie',
    state: 'pennsylvania',
    regions: ['Erie', 'Meadville and Sharon', 'Warren and Bradford', 'Oil City and DuBois'],
  },
  {
    name: 'Diocese of Altoona-Johnstown',
    slug: 'altoona-johnstown',
    state: 'pennsylvania',
    regions: ['Altoona and Bedford', 'Johnstown and Somerset', 'State College and Lock Haven'],
  },
  {
    name: 'Diocese of Harrisburg',
    slug: 'harrisburg',
    state: 'pennsylvania',
    regions: [
      'Harrisburg and Carlisle',
      'York and Gettysburg',
      'Lancaster and Lebanon',
      'Chambersburg',
      'Sunbury and Bloomsburg',
    ],
  },
  {
    name: 'Diocese of Allentown',
    slug: 'allentown',
    state: 'pennsylvania',
    regions: ['Allentown', 'Bethlehem and Easton', 'Reading', 'Pottsville and Jim Thorpe'],
  },
  {
    name: 'Diocese of Scranton',
    slug: 'scranton',
    state: 'pennsylvania',
    regions: [
      'Scranton',
      'Wilkes-Barre and Pittston',
      'Hazleton',
      'The Poconos',
      'Honesdale and Montrose',
      'Williamsport',
      'Towanda and Wellsboro',
    ],
  },
  {
    name: 'Archdiocese of Philadelphia',
    slug: 'philadelphia',
    state: 'pennsylvania',
    regions: [
      'Center City and South Philadelphia',
      'Northeast Philadelphia',
      'North and West Philadelphia',
      'Bucks County',
      'Montgomery County',
      'Chester County',
      'Delaware County',
    ],
  },
  {
    name: 'Archdiocese of Chicago',
    slug: 'chicago',
    state: 'illinois',
    regions: [
      'Chicago’s Loop and West Side',
      'Chicago’s North Side',
      'Chicago’s Northwest Side',
      'Chicago’s Southwest Side',
      'Chicago’s South Side',
      'Evanston and the North Shore',
      'Waukegan and Lake County',
      'Des Plaines and Schaumburg',
      'Oak Park and Cicero',
      'Oak Lawn and Orland Park',
      'Calumet City and Harvey',
    ],
  },
  {
    name: 'Diocese of Joliet',
    slug: 'joliet',
    state: 'illinois',
    regions: [
      'Elmhurst and Lombard',
      'Wheaton and Carol Stream',
      'Naperville and Downers Grove',
      'Joliet and Lockport',
      'New Lenox and Frankfort',
      'Morris and Yorkville',
      'Kankakee and Watseka',
    ],
  },
  {
    name: 'Diocese of Peoria',
    slug: 'peoria',
    state: 'illinois',
    regions: [
      'Peoria and Pekin',
      'Bloomington and Pontiac',
      'Champaign and Danville',
      'Rock Island and Moline',
      'Galesburg and Macomb',
      'LaSalle and Ottawa',
    ],
  },
  {
    name: 'Diocese of Belleville',
    slug: 'belleville',
    state: 'illinois',
    regions: [
      'Belleville and East St. Louis',
      'Waterloo and Red Bud',
      'Breese and Centralia',
      'Carbondale and Marion',
      'Mount Vernon and Olney',
    ],
  },
  {
    name: 'Diocese of Rockford',
    slug: 'rockford',
    state: 'illinois',
    regions: [
      'Rockford and Belvidere',
      'Crystal Lake and McHenry',
      'Elgin and Carpentersville',
      'Aurora and St. Charles',
      'DeKalb and Sycamore',
      'Dixon and Sterling',
      'Freeport and Galena',
    ],
  },
  {
    name: 'Diocese of Springfield in Illinois',
    slug: 'springfield-il',
    state: 'illinois',
    regions: [
      'Springfield and Chatham',
      'Jacksonville and Petersburg',
      'Quincy and Pittsfield',
      'Decatur and Taylorville',
      'Mattoon and Paris',
      'Effingham and Newton',
      'Litchfield and Carlinville',
      'Alton and Jerseyville',
      'Edwardsville and Highland',
    ],
  },
  {
    name: 'Archdiocese of Milwaukee',
    slug: 'milwaukee',
    state: 'wisconsin',
    regions: [
      'Milwaukee North Side',
      'Milwaukee South Side',
      'West Allis and Wauwatosa',
      'Waukesha and Brookfield',
      'Pewaukee and Oconomowoc',
      'West Bend and Hartford',
      'Cedarburg and Mequon',
      'Beaver Dam and Mayville',
      'Fond du Lac and Ripon',
      'Sheboygan and Plymouth',
      'Racine and Burlington',
      'Kenosha and Twin Lakes',
      'Lake Geneva and Whitewater',
    ],
  },
  {
    name: 'Diocese of La Crosse',
    slug: 'la-crosse',
    state: 'wisconsin',
    regions: [
      'La Crosse and Onalaska',
      'Tomah and Sparta',
      'Mauston and Necedah',
      'Viroqua and Richland Center',
      'Arcadia and Galesville',
      'Eau Claire and Menomonie',
      'Chippewa Falls and Stanley',
      'Durand and Ellsworth',
      'Marshfield and Neillsville',
      'Wausau and Mosinee',
      'Stevens Point and Plover',
      'Wisconsin Rapids',
    ],
  },
  {
    name: 'Diocese of Green Bay',
    slug: 'green-bay',
    state: 'wisconsin',
    regions: [
      'Green Bay and De Pere',
      'Kewaunee and Luxemburg',
      'Door County',
      'Appleton and Kaukauna',
      'Oshkosh and Neenah',
      'Manitowoc and Two Rivers',
      'Chilton and Kiel',
      'Shawano and Clintonville',
      'Pulaski and Seymour',
      'Waupaca and New London',
      'Marinette and Oconto',
      'Antigo and Crandon',
    ],
  },
  {
    name: 'Diocese of Madison',
    slug: 'madison',
    state: 'wisconsin',
    regions: [
      'Madison and Janesville',
      'Waunakee and Watertown',
      'Platteville and Monroe',
      'Baraboo and Portage',
    ],
  },
  {
    name: 'Diocese of Superior',
    slug: 'superior',
    state: 'wisconsin',
    regions: [
      'Superior and Solon Springs',
      'Ashland and Hurley',
      'Bayfield and Iron River',
      'Hayward and Spooner',
      'Rice Lake and Barron',
      'Hudson and River Falls',
      'Amery and Osceola',
      'Ladysmith and Bruce',
      'Medford and Park Falls',
      'Rhinelander and Merrill',
      'Eagle River and Woodruff',
    ],
  },
  {
    name: 'Archdiocese of Saint Paul and Minneapolis',
    slug: 'saint-paul-minneapolis',
    state: 'minnesota',
    regions: [
      'Minneapolis, North Side',
      'Minneapolis, South Side',
      'St. Paul',
      'Maplewood and Shoreview',
      'Woodbury and Stillwater',
      'Blaine and Forest Lake',
      'Maple Grove and Plymouth',
      'Edina and Bloomington',
      'Eagan and Burnsville',
      'Buffalo and Delano',
      'Chaska and Waconia',
      'Shakopee and New Prague',
      'Faribault and Northfield',
      'Hastings and Red Wing',
    ],
  },
  {
    name: 'Diocese of Winona-Rochester',
    slug: 'winona-rochester',
    state: 'minnesota',
    regions: [
      'Rochester and Wabasha',
      'Winona and Caledonia',
      'Austin and Owatonna',
      'Mankato and Fairmont',
      'Worthington and Pipestone',
    ],
  },
  {
    name: 'Diocese of New Ulm',
    slug: 'new-ulm',
    state: 'minnesota',
    regions: [
      'New Ulm and St. Peter',
      'Marshall and Redwood Falls',
      'Willmar and Montevideo',
      'Hutchinson and Litchfield',
    ],
  },
  {
    name: 'Diocese of Saint Cloud',
    slug: 'saint-cloud',
    state: 'minnesota',
    regions: [
      'St. Cloud',
      'Albany and Melrose',
      'Cold Spring and Paynesville',
      'Little Falls and Pierz',
      'Mille Lacs and Foley',
      'Elk River and Cambridge',
      'Sauk Centre and Belgrade',
      'Alexandria and Morris',
      'Fergus Falls and Wadena',
    ],
  },
  {
    name: 'Diocese of Duluth',
    slug: 'duluth',
    state: 'minnesota',
    regions: [
      'Duluth and Pine City',
      'Iron Range and Ely',
      'Grand Rapids and Bigfork',
      'Brainerd and Crosslake',
    ],
  },
  {
    name: 'Diocese of Crookston',
    slug: 'crookston',
    state: 'minnesota',
    regions: ['Bemidji and Park Rapids', 'Moorhead and Detroit Lakes', 'Crookston and Thief River'],
  },
  {
    name: 'Diocese of Des Moines',
    slug: 'des-moines',
    state: 'iowa',
    regions: [
      'Des Moines',
      'West Des Moines and Ankeny',
      'Council Bluffs and Harlan',
      'Atlantic and Guthrie Center',
      'Creston and Red Oak',
    ],
  },
  {
    name: 'Diocese of Davenport',
    slug: 'davenport',
    state: 'iowa',
    regions: ['Davenport and Clinton', 'Iowa City and Grinnell', 'Burlington and Ottumwa'],
  },
  {
    name: 'Diocese of Sioux City',
    slug: 'sioux-city',
    state: 'iowa',
    regions: ['Sioux City and the northwest'],
  },
  {
    name: 'Diocese of Kansas City-Saint Joseph',
    slug: 'kansas-city',
    state: 'missouri',
    regions: ['Kansas City, Missouri', 'Lee’s Summit and Clinton', 'St. Joseph and Chillicothe'],
  },
  {
    name: 'Archdiocese of Saint Louis',
    slug: 'saint-louis',
    state: 'missouri',
    regions: [
      'St. Louis',
      'Florissant and Overland',
      'Clayton and Chesterfield',
      'Kirkwood and Mehlville',
      'St. Charles and O’Fallon',
      'Washington and Troy',
      'Festus and Arnold',
      'Farmington and Perryville',
    ],
  },
  {
    name: 'Diocese of Jefferson City',
    slug: 'jefferson-city',
    state: 'missouri',
    regions: [
      'Jefferson City',
      'Hermann and Westphalia',
      'Lake of the Ozarks',
      'Rolla and St. Robert',
      'Columbia and Mexico',
      'Sedalia and Marshall',
      'Hannibal and Kirksville',
    ],
  },
  {
    name: 'Diocese of Springfield-Cape Girardeau',
    slug: 'springfield-cape-girardeau',
    state: 'missouri',
    regions: [
      'Springfield, Missouri',
      'Joplin and Neosho',
      'Monett and Branson',
      'Lebanon and Bolivar',
      'Salem and West Plains',
      'Cape Girardeau and Jackson',
      'Sikeston and Poplar Bluff',
    ],
  },
  {
    name: 'Archdiocese of Baltimore',
    slug: 'baltimore',
    state: 'maryland',
    regions: [
      'Baltimore',
      'Baltimore’s suburbs',
      'Annapolis and Glen Burnie',
      'Columbia and Ellicott City',
      'Bel Air and Aberdeen',
      'Frederick and Westminster',
      'Hagerstown and Cumberland',
    ],
  },
  {
    name: 'Archdiocese of Washington',
    slug: 'washington',
    state: 'washington-dc',
    regions: [
      'Northwest DC',
      'Northeast and Southeast DC',
      'Bethesda and Rockville',
      'Silver Spring and Wheaton',
      'Prince George’s County',
      'Southern Maryland',
    ],
  },
  {
    name: 'Diocese of Wilmington',
    slug: 'wilmington',
    state: 'delaware',
    regions: [
      'Wilmington, Delaware',
      'Newark and Middletown',
      'Dover and the beaches',
      'Maryland’s Eastern Shore',
    ],
  },
  {
    name: 'Diocese of Buffalo',
    slug: 'buffalo',
    state: 'new-york',
    regions: [
      'Buffalo',
      'Buffalo’s northern suburbs',
      'Cheektowaga and Lancaster',
      'Buffalo’s southern suburbs',
      'Niagara Falls and Lockport',
      'Batavia and Medina',
      'Jamestown and Dunkirk',
      'Olean and Wellsville',
    ],
  },
  {
    name: 'Diocese of Rochester',
    slug: 'rochester',
    state: 'new-york',
    regions: [
      'Rochester, New York',
      'Rochester’s suburbs',
      'Geneseo and Dansville',
      'Wayne County, New York',
      'Geneva and Canandaigua',
      'Auburn and Ithaca',
      'Elmira and Corning',
    ],
  },
] as const
export type Region = (typeof DIOCESES)[number]['regions'][number]
export const REGIONS: readonly Region[] = DIOCESES.flatMap((d): readonly Region[] => d.regions)
export type Diocese = (typeof DIOCESES)[number]
export type DioceseSlug = Diocese['slug']

/** The dioceses on a state's page. */
export const diocesesOf = (state: StateSlug): readonly Diocese[] =>
  DIOCESES.filter((d) => d.state === state)

const STATE_OF = new Map<Region, StateSlug>(
  DIOCESES.flatMap((d) => d.regions.map((r): [Region, StateSlug] => [r, d.state])),
)
/** The state whose page has this region. */
export const stateOf = (region: Region): StateSlug => STATE_OF.get(region)!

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
  /** For a church that isn't in data/times. */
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

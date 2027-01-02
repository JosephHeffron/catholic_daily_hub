import {
  diocesesOf,
  DIOCESES,
  type DioceseSlug,
  type StateSlug,
  type TimesChurch,
} from './timesTable'

// The churches of the times tables, one file per diocese (data/times/<slug>.json), each opened only
// when it is asked for. SERVER ONLY: together they are far too big for a browser, which fetches the
// dioceses it needs (lib/parishes/timesLists.ts).

const FILES: Record<DioceseSlug, () => Promise<{ default: unknown }>> = {
  cincinnati: () => import('@/data/times/cincinnati.json'),
  covington: () => import('@/data/times/covington.json'),
  columbus: () => import('@/data/times/columbus.json'),
  toledo: () => import('@/data/times/toledo.json'),
  cleveland: () => import('@/data/times/cleveland.json'),
  youngstown: () => import('@/data/times/youngstown.json'),
  steubenville: () => import('@/data/times/steubenville.json'),
  indianapolis: () => import('@/data/times/indianapolis.json'),
  evansville: () => import('@/data/times/evansville.json'),
  'fort-wayne-south-bend': () => import('@/data/times/fort-wayne-south-bend.json'),
  gary: () => import('@/data/times/gary.json'),
  'lafayette-in-indiana': () => import('@/data/times/lafayette-in-indiana.json'),
  louisville: () => import('@/data/times/louisville.json'),
  lexington: () => import('@/data/times/lexington.json'),
  owensboro: () => import('@/data/times/owensboro.json'),
  'wheeling-charleston': () => import('@/data/times/wheeling-charleston.json'),
  detroit: () => import('@/data/times/detroit.json'),
  'grand-rapids': () => import('@/data/times/grand-rapids.json'),
  lansing: () => import('@/data/times/lansing.json'),
  kalamazoo: () => import('@/data/times/kalamazoo.json'),
  saginaw: () => import('@/data/times/saginaw.json'),
  gaylord: () => import('@/data/times/gaylord.json'),
  marquette: () => import('@/data/times/marquette.json'),
  pittsburgh: () => import('@/data/times/pittsburgh.json'),
  greensburg: () => import('@/data/times/greensburg.json'),
  erie: () => import('@/data/times/erie.json'),
  'altoona-johnstown': () => import('@/data/times/altoona-johnstown.json'),
  harrisburg: () => import('@/data/times/harrisburg.json'),
  allentown: () => import('@/data/times/allentown.json'),
  scranton: () => import('@/data/times/scranton.json'),
  philadelphia: () => import('@/data/times/philadelphia.json'),
  chicago: () => import('@/data/times/chicago.json'),
  joliet: () => import('@/data/times/joliet.json'),
  peoria: () => import('@/data/times/peoria.json'),
  belleville: () => import('@/data/times/belleville.json'),
  rockford: () => import('@/data/times/rockford.json'),
  'springfield-il': () => import('@/data/times/springfield-il.json'),
  milwaukee: () => import('@/data/times/milwaukee.json'),
  'la-crosse': () => import('@/data/times/la-crosse.json'),
  'green-bay': () => import('@/data/times/green-bay.json'),
  madison: () => import('@/data/times/madison.json'),
  superior: () => import('@/data/times/superior.json'),
  'saint-paul-minneapolis': () => import('@/data/times/saint-paul-minneapolis.json'),
  'winona-rochester': () => import('@/data/times/winona-rochester.json'),
  'new-ulm': () => import('@/data/times/new-ulm.json'),
  'saint-cloud': () => import('@/data/times/saint-cloud.json'),
  duluth: () => import('@/data/times/duluth.json'),
  crookston: () => import('@/data/times/crookston.json'),
  'des-moines': () => import('@/data/times/des-moines.json'),
  davenport: () => import('@/data/times/davenport.json'),
  'sioux-city': () => import('@/data/times/sioux-city.json'),
  'kansas-city': () => import('@/data/times/kansas-city.json'),
  'saint-louis': () => import('@/data/times/saint-louis.json'),
  'jefferson-city': () => import('@/data/times/jefferson-city.json'),
  'springfield-cape-girardeau': () => import('@/data/times/springfield-cape-girardeau.json'),
  baltimore: () => import('@/data/times/baltimore.json'),
  washington: () => import('@/data/times/washington.json'),
  wilmington: () => import('@/data/times/wilmington.json'),
  buffalo: () => import('@/data/times/buffalo.json'),
  rochester: () => import('@/data/times/rochester.json'),
}

export const churchesOf = async (diocese: DioceseSlug): Promise<TimesChurch[]> =>
  (await FILES[diocese]()).default as TimesChurch[]

const together = async (dioceses: readonly { slug: DioceseSlug }[]): Promise<TimesChurch[]> =>
  (await Promise.all(dioceses.map((d) => churchesOf(d.slug)))).flat()

/** The churches on a state's page. */
export const churchesIn = (state: StateSlug) => together(diocesesOf(state))

/** Every church in every table. */
export const allChurches = () => together(DIOCESES)

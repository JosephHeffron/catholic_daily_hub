import { signedInOwner, sessionToken } from '@/lib/accounts/http'
import { haversineMiles } from '@/lib/parishes/distance'
import { allChurches, churchesOf } from '@/lib/parishes/timesData'
import { diocesesNear } from '@/lib/parishes/timesLists'
import { countsOf, countUp } from '@/lib/store'
import { toISODate, todayInZone } from '@/lib/utils/date'
import { KEPT_DAYS } from './view'

// Daily totals for the owner's statistics page, one Redis hash a day (`traffic:<day>`), and
// nothing about who was counted. SERVER ONLY. A page costs one command, and one more when it starts
// a visit. The fields:
//
//   page|<page id>              a page opened (pages.ts)
//   visit|<source>|<screen>     a visit begun
//   church|<church id>          a church's times opened, or church|other for one not in our tables
//   search|near, |place, |none  a parish search: by location, by place name, or a place not found
//   area|<diocese>              the diocese searched in, or area|elsewhere
//   do|sign-in, do|quiz         a member signed in, or finished a quiz

/**
 * The most counts one server adds in a day. The database's free plan allows a set number of
 * commands a month, and accounts need them too.
 */
export const MOST_A_DAY = 5_000
let spent = { day: '', count: 0 }
/** For tests. */
export const resetSpent = () => void (spent = { day: '', count: 0 })

const dayKey = (day: string) => `traffic:${day}`

/** Adds one to each count for today. Never throws: a page must work whether or not it is counted. */
export async function count(...fields: string[]): Promise<void> {
  const day = toISODate(todayInZone())
  if (spent.day !== day) spent = { day, count: 0 }
  if (spent.count + fields.length > MOST_A_DAY) return
  spent.count += fields.length
  try {
    await countUp(dayKey(day), fields, KEPT_DAYS * 24 * 3600)
  } catch {}
}

/** The counts of each of these days (YYYY-MM-DD), in order. */
export const countsFor = (days: string[]) => countsOf(days.map(dayKey))

export async function countChurch(id: string): Promise<void> {
  const church = (await allChurches()).find((c) => c.id === id || c.osm?.includes(id))
  await count(`church|${church?.id ?? 'other'}`)
}

/** The diocese of the nearest church in our tables within `miles`, or "elsewhere". */
async function areaOf(place: { lat: number; lon: number }, miles: number): Promise<string> {
  let best = { slug: 'elsewhere', away: miles }
  for (const { slug } of diocesesNear(place, miles))
    for (const church of await churchesOf(slug)) {
      const away = haversineMiles(place, church)
      if (away <= best.away) best = { slug, away }
    }
  return best.slug
}

/** Counts a search in the parish finder. The place itself is not kept, only its diocese. */
export async function countSearch(
  req: Request,
  how: 'near' | 'place' | 'none',
  place?: { lat: number; lon: number },
  miles = 0,
): Promise<void> {
  try {
    // Only someone signed in could be the owner, so nobody else costs a look.
    if (sessionToken(req) && (await signedInOwner(req))) return
    await count(`search|${how}`, ...(place ? [`area|${await areaOf(place, miles)}`] : []))
  } catch {}
}

import { geocode } from '@/lib/parishes/geocode'
import { allChurches } from '@/lib/parishes/timesData'
import { applySentTimes, type SentTimes, type TimesChurch } from '@/lib/parishes/timesTable'
import {
  listAdd,
  listNewest,
  listRemove,
  storeDelete,
  storeGet,
  storeGetMany,
  storeSet,
} from '@/lib/store'
import { toTimes, type NewChurch, type Published, type TimesBody } from './rules'

// Unit 124: the times the owner approved. They say nothing about who sent them. At the next
// re-reading they move into data/times, whose newer `checked` date then wins.
// SERVER ONLY.
//
//   times:<church>   one church's approved times (SentTimes)
//   times            the ids of those churches, by the time they were approved

const LIST = 'times'
const timesKey = (id: string) => `times:${id}`

export const approvedTimes = async (): Promise<SentTimes[]> =>
  (await storeGetMany<SentTimes>((await listNewest(LIST, 1000)).map(timesKey))).filter(
    (t): t is SentTimes => t !== null,
  )

/** One church's approved times, by its id in our list. */
export const approvedTimesFor = (id: string) => storeGet<SentTimes>(timesKey(id))

/** Every state's table as visitors see it. */
export const shownChurches = async (): Promise<TimesChurch[]> => {
  const [churches, sent] = await Promise.all([allChurches(), approvedTimes()])
  return applySentTimes(churches, sent)
}

/** An id like those in data/times, so the same church sent in twice is one church. */
export const churchId = ({ name, town }: { name: string; town: string }) =>
  `${name} ${town}`
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f'’.]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export const idOf = (body: TimesBody) => body.church ?? (body.details ? churchId(body.details) : '')

/** Where it is, for "Near me": its address, or else its city and ZIP code. */
async function locate({ address }: NewChurch): Promise<{ lat: number; lon: number } | null> {
  for (const query of [address, address.slice(address.indexOf(',') + 1)]) {
    const place = await geocode(query).catch(() => null)
    if (place) return { lat: Number(place.lat.toFixed(4)), lon: Number(place.lon.toFixed(4)) }
  }
  return null
}

/** Shows the times on the page. `checked` is the day the member read them. */
export async function publishTimes(
  body: TimesBody,
  checked: string,
): Promise<'shown' | 'shown, not on the map' | 'gone'> {
  const id = idOf(body)
  const listed = (await allChurches()).some((c) => c.id === id)
  const place = body.details && !listed ? await locate(body.details) : null
  // Without a place it is far from everyone, so "Near me" leaves it out.
  const church = body.details
    ? { ...body.details, ...(place ?? { lat: 0, lon: 0 }) }
    : (await storeGet<SentTimes>(timesKey(id)))?.church
  if (!listed && !church) return 'gone'
  const next: SentTimes = {
    id,
    ...toTimes(body),
    source: body.source,
    checked,
    ...(listed ? {} : { church }),
  }
  await storeSet(timesKey(id), next)
  await listAdd(LIST, Date.now(), id)
  return body.details && !listed && !place ? 'shown, not on the map' : 'shown'
}

/** Takes them off the page again; a listed church goes back to the times in our data. */
export async function takeDownTimes(id: string): Promise<void> {
  await storeDelete(timesKey(id))
  await listRemove(LIST, id)
}

export const publishedTimes = async (): Promise<Published[]> =>
  (await shownChurches())
    .filter((c) => c.sentIn)
    .map(({ id, name, town, checked = '' }) => ({ id, name, town, checked }))
    .sort((a, b) => b.checked.localeCompare(a.checked) || a.name.localeCompare(b.name))

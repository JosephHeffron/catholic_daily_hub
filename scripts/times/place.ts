// Finds where each church in an entries file stands, and which church on OpenStreetMap it is.
//
//   node --import ./scripts/times/register.mjs scripts/times/place.ts <entries.ts> <folder>
//
// In the folder it keeps what it has asked for, so it can be run again:
//   census.json   the US Census Bureau's point for each address (public domain)
//   map.json      the churches OpenStreetMap has in the area (credited on the page)
//   places.json   { "<id>": { "lat", "lon", "osm" } }, which scripts/times/build.ts reads
// and it reads what was settled by hand:
//   hand.json     { "<id>": { "at"?: [lat, lon], "osm"?: ["way-123"] } }; "osm": [] means none
//
// It prints every church to look at by hand: no point, a point far from the church on the map, or
// no church there with a matching name. The Census is sometimes miles off.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { haversineMiles } from '@/lib/parishes/distance'
import { USER_AGENT } from '@/lib/utils/http'
import type { Entries } from './entries'
import { each } from './web'

type Point = { lat: number; lon: number }
type MapChurch = Point & { id: string; tags: Record<string, string> }

const [file, folder] = process.argv.slice(2)
if (!file || !folder) throw new Error('Usage: place.ts <entries.ts> <folder>')
const kept = <T>(name: string, none: T): T =>
  existsSync(`${folder}/${name}`)
    ? (JSON.parse(readFileSync(`${folder}/${name}`, 'utf8')) as T)
    : none
const keep = (name: string, value: unknown) =>
  writeFileSync(`${folder}/${name}`, JSON.stringify(value, null, 1))

const { churches } = ((await import(pathToFileURL(file).href)) as { default: Entries }).default
const hand = kept<Record<string, { at?: [number, number]; osm?: string[] }>>('hand.json', {})

async function ask<T>(url: string, init: RequestInit = {}): Promise<T | null> {
  for (let tries = 0; tries < 3; tries++)
    try {
      const res = await fetch(url, {
        ...init,
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(180_000),
      })
      if (res.ok) return (await res.json()) as T
    } catch {
      // Asked again below.
    }
  return null
}

// 1. The address, from the Census. Its state must agree; a different ZIP code is worth a look.
const census = kept<Record<string, Point & { matched: string }>>('census.json', {})
type Census = {
  result: { addressMatches: { matchedAddress: string; coordinates: { x: number; y: number } }[] }
}
const CENSUS = 'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress'
await each(
  churches.filter((c) => !census[c.address]),
  6,
  async ({ address }) => {
    const query = new URLSearchParams({ benchmark: 'Public_AR_Current', format: 'json', address })
    const got = await ask<Census>(`${CENSUS}?${query}`)
    const best = got?.result.addressMatches[0]
    const state = /, ([A-Z]{2}) \d{5}$/.exec(address)?.[1]
    if (best?.matchedAddress.includes(`, ${state}, `))
      census[address] = {
        lat: best.coordinates.y,
        lon: best.coordinates.x,
        matched: best.matchedAddress,
      }
  },
)
keep('census.json', census)

// 2. The places of worship on OpenStreetMap around them, asked for once.
const points = churches.flatMap((c) => {
  const at = hand[c.id]?.at
  return at ? [{ lat: at[0], lon: at[1] }] : census[c.address] ? [census[c.address]] : []
})
let map = kept<MapChurch[] | null>('map.json', null)
if (!map && points.length) {
  const edge = (pick: (...n: number[]) => number, key: keyof Point) =>
    pick(...points.map((p) => p[key]))
  const box = [
    edge(Math.min, 'lat') - 0.1,
    edge(Math.min, 'lon') - 0.1,
    edge(Math.max, 'lat') + 0.1,
    edge(Math.max, 'lon') + 0.1,
  ].join(',')
  const query = `[out:json][timeout:170];nwr["amenity"="place_of_worship"]["denomination"~"^(roman_)?catholic$"](${box});out center tags;`
  type Found = { type: string; id: number; center?: Point; tags: Record<string, string> } & Point
  const got = await ask<{ elements: Found[] }>('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: new URLSearchParams({ data: query }),
  })
  if (got) {
    map = got.elements.map(({ type, id, center, lat, lon, tags }) => ({
      id: `${type}-${id}`,
      ...(center ?? { lat, lon }),
      tags,
    }))
    keep('map.json', map)
  } else console.log('OpenStreetMap didn’t answer: run this again later for its ids.')
}

// 3. The church on the map: close by, with the same name, and tagged Catholic (map.json has no
// others).
const COMMON = new Set(
  'saint saints st ss sts of the and our lady catholic roman church chapel parish'.split(' '),
)
const words = (name = '') =>
  name
    .toLowerCase()
    .replace(/['’]s?\b/g, '')
    .split(/[^a-z]+/)
    .filter((w) => w && !COMMON.has(w))
const sameName = (a: string, b?: string) => {
  const [x, y] = [words(a), words(b)]
  const within = (p: string[], q: string[]) => p.length > 0 && p.every((w) => q.includes(w))
  return within(x, y) || within(y, x)
}
const byId = new Map((map ?? []).map((m) => [m.id, m]))

const places: Record<string, Point & { osm?: string[] }> = {}
const look: string[] = []
for (const c of churches) {
  const { at, osm: chosen } = hand[c.id] ?? {}
  const guess = at ? { lat: at[0], lon: at[1] } : census[c.address]
  const near = (map ?? [])
    .map((m) => ({ ...m, miles: guess ? haversineMiles(guess, m) : Infinity }))
    .filter((m) => m.miles < 1)
    .sort((a, b) => a.miles - b.miles)
  const osm =
    chosen ?? near.filter((m) => m.miles < 0.4 && sameName(c.name, m.tags.name)).map((m) => m.id)
  const building = osm.length ? byId.get(osm[0]) : undefined
  // The building on the map is surer than an address.
  const place = at ? guess : (building ?? guess)
  const say = (what: string) => look.push(`${c.id} | ${c.address} | ${what}`)
  if (!place) {
    const named = (map ?? []).filter((m) => sameName(c.name, m.tags.name))
    say(
      `no point; same name on the map: ${named.map((m) => `${m.id} (${m.lat}, ${m.lon})`).join(', ')}`,
    )
  }
  if (place)
    places[c.id] = {
      lat: Number(place.lat.toFixed(4)),
      lon: Number(place.lon.toFixed(4)),
      ...(osm.length && { osm }),
    }
  if (chosen || !place) continue
  const zip = c.address.slice(-5)
  if (!at && !census[c.address].matched.endsWith(zip)) say(`Census: ${census[c.address].matched}`)
  if (osm.length > 1) say(`${osm.length} on the map: ${osm.join(', ')}`)
  if (!osm.length) {
    const close = near.slice(0, 3).map((m) => `${m.id} “${m.tags.name}” ${m.miles.toFixed(2)} mi`)
    say(`not on the map${close.length ? `; near it: ${close.join('; ')}` : ''}`)
  }
}
keep('places.json', places)
const taken = Object.values(places).flatMap((p) => p.osm ?? [])
for (const id of new Set(taken.filter((x, i) => taken.indexOf(x) !== i)))
  look.push(`${id} is on more than one church`)
console.log(
  `${churches.length} churches, ${Object.keys(places).length} placed, ${taken.length} ids`,
)
for (const line of look) console.log('LOOK', line)

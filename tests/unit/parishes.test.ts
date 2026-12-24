import { readFileSync } from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import zlib from 'node:zlib'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { features } from '@/lib/config/features'
import { getParishDetails, hasOldWebsite, readParishSite } from '@/lib/parishes/details'
import {
  churchTitle,
  findParishes,
  fromNominatim,
  getParish,
  OVERPASS_ENDPOINTS,
  idQuery,
  isCatholicPlace,
  isParishId,
  BACKUP_QUERIES,
  HEDGE_MS,
  OVERPASS_STAGGER_MS,
  overpass,
  duplicateKey,
  mergeDuplicates,
  nominatimSearch,
  normalizeWebsite,
  parseOverpass,
  radiusQuery,
} from '@/lib/parishes/directory'
import { parseStored } from '@/lib/parishes/client'
import { haversineMiles, roundCoord } from '@/lib/parishes/distance'
import {
  EXTRACTIONS_PER_HOUR,
  extractSchedule,
  setExtractionClient,
  takeBudget,
  type ParseClient,
} from '@/lib/parishes/extract'
import {
  MAX_BYTES,
  checkUrl,
  createGetter,
  guardedLookup,
  nodeGet,
  isBlockedAddress,
  safeFetch,
  type Getter,
  type RawResponse,
} from '@/lib/parishes/fetchSite'
import { geocode, parseNominatim } from '@/lib/parishes/geocode'
import { setNominatimSpacing } from '@/lib/parishes/nominatim'
import { BACKUPS_PER_HOUR, hourKey } from '@/lib/parishes/limit'
import { findBulletinLink, findFeedLink, findScheduleLinks, htmlToText } from '@/lib/parishes/html'
import { robotsAllows } from '@/lib/parishes/robots'
import { cleanSchedule, normalizeTime, type ModelSchedule } from '@/lib/parishes/schema'
import { cacheDelete, cacheGet, cacheSet } from '@/lib/utils/cache'
import type { Parish, ParishDetails } from '@/lib/parishes/types'

const fixture = (name: string) =>
  readFileSync(path.join(__dirname, '../fixtures/parishes', name), 'utf8')
const HOME = fixture('home.html')
const SCHEDULE = fixture('schedule.html')
const FEED = fixture('feed.xml')
const OVERPASS = JSON.parse(fixture('overpass.json'))

const html = (body: string): RawResponse => ({
  status: 200,
  contentType: 'text/html; charset=utf-8',
  body,
})
const notFound: RawResponse = { status: 404, contentType: 'text/html', body: '' }

/** A fake site: URL → response; anything else is a 404. Records what was requested. */
function fakeSite(pages: Record<string, RawResponse>) {
  const requested: string[] = []
  const get: Getter = async (url) => {
    requested.push(url.toString())
    return pages[url.toString()] ?? notFound
  }
  return { get, requested }
}

const modelOutput: ModelSchedule = {
  masses: [
    { day: 'Sunday', time: '10:30', vigil: false, language: null, note: null },
    { day: 'Sunday', time: '8:00', vigil: false, language: null, note: null },
    { day: 'Saturday', time: '17:00', vigil: true, language: null, note: null },
    { day: 'Sunday', time: '13:00', vigil: false, language: 'Spanish', note: null },
    { day: 'Monday', time: '7:00', vigil: false, language: null, note: null },
    { day: 'Tuesday', time: '25:00', vigil: false, language: null, note: null },
    { day: 'Sunday', time: '8:00', vigil: false, language: null, note: null },
  ],
  confessions: [{ day: 'Saturday', start: '15:30', end: '16:30', note: null }],
  confessionNote: 'Or by appointment',
  holyDayMasses: [],
  holyDayNote: null,
  adoration: null,
  officeHours: null,
  confidence: 'high',
}

function fakeClient(response: Partial<{ stop_reason: string; parsed_output: unknown }> | Error) {
  const parse = vi.fn(async () => {
    if (response instanceof Error) throw response
    return { stop_reason: 'end_turn', parsed_output: null, ...response }
  })
  return { client: { messages: { parse } } as unknown as ParseClient, parse }
}

afterEach(() => setExtractionClient(undefined))

describe('distance', () => {
  it('measures miles between two points', () => {
    // Times Square to the Empire State Building is about 0.8 miles.
    expect(
      haversineMiles({ lat: 40.758, lon: -73.9855 }, { lat: 40.7484, lon: -73.9857 }),
    ).toBeCloseTo(0.66, 1)
    expect(haversineMiles({ lat: 0, lon: 0 }, { lat: 0, lon: 0 })).toBe(0)
  })
  it('rounds coordinates to two decimals', () => {
    expect(roundCoord(40.758912)).toBe(40.76)
    expect(roundCoord(-73.98549)).toBe(-73.99)
  })
})

describe('geocoding', () => {
  it('parses a Nominatim answer and shortens the label', () => {
    expect(
      parseNominatim([
        {
          lat: '41.25',
          lon: '-95.93',
          display_name: 'Omaha, Douglas County, Nebraska, United States',
        },
      ]),
    ).toEqual({
      lat: 41.25,
      lon: -95.93,
      label: 'Omaha, Douglas County, Nebraska',
    })
    expect(parseNominatim([])).toBeNull()
    expect(parseNominatim({})).toBeNull()
    expect(parseNominatim([{ lat: 'x', lon: '1' }])).toBeNull()
  })

  it('asks Nominatim once with our User-Agent and caches the answer', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json([{ lat: '41.25', lon: '-95.93', display_name: 'Omaha' }]),
    )
    vi.stubGlobal('fetch', fetchMock)
    expect(await geocode('  Omaha,   NE ')).toMatchObject({ lat: 41.25, lon: -95.93 })
    expect(await geocode('omaha, ne')).toMatchObject({ lat: 41.25 })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain('countrycodes=us')
    expect(url).toContain('q=omaha%2C+ne')
    expect((init.headers as Record<string, string>)['User-Agent']).toMatch(/CatholicDailyHub/)
  })
})

describe('parish directory (OpenStreetMap)', () => {
  it('builds radius and id queries for Catholic places of worship', () => {
    const q = radiusQuery(40.75, -73.99, 5)
    expect(q).toContain('around:8047,40.75,-73.99')
    expect(q).toMatch(/out center tags;$/) // no count cap: it would cut before sorting by distance
    expect(q).toContain(
      'nwr["amenity"="place_of_worship"]["denomination"~"^(catholic|roman_catholic)$"](around:8047,40.75,-73.99);',
    )
    expect(q).toContain(
      'nwr["building"~"^(cathedral|basilica)$"]["denomination"~"^(catholic|roman_catholic)$"](around:',
    )
    expect(q).toContain(
      'nwr["amenity"="place_of_worship"][!"denomination"]["name"~"basilica",i](around:',
    )
    expect(q).not.toContain('religion') // cathedrals are often mapped without religion=christian
    expect(idQuery('way-202')).toBe('[out:json][timeout:10];way(202);out center tags;')
    expect(idQuery('node-1;out')).toBeNull()
    expect(isParishId('relation-5')).toBe(true)
    expect(isParishId('../etc')).toBe(false)
  })

  it('accepts cathedrals and basilicas however they are mapped', () => {
    const w = { amenity: 'place_of_worship' }
    expect(isCatholicPlace({ ...w, religion: 'christian', denomination: 'roman_catholic' })).toBe(
      true,
    )
    expect(isCatholicPlace({ ...w, denomination: 'catholic' })).toBe(true) // no religion tag
    expect(
      isCatholicPlace({ building: 'cathedral', denomination: 'roman_catholic', name: 'St. X' }),
    ).toBe(true)
    expect(isCatholicPlace({ ...w, name: 'Basilica of the Sacred Heart' })).toBe(true)
    expect(isCatholicPlace({ ...w, name: 'Christ Church Cathedral' })).toBe(false) // may be Episcopal
    expect(isCatholicPlace({ ...w, denomination: 'old_catholic', name: 'St. Basilica' })).toBe(
      false,
    )
    expect(isCatholicPlace({ ...w, denomination: 'anglican', name: 'Basilica' })).toBe(false)
    expect(isCatholicPlace({ building: 'church', denomination: 'roman_catholic' })).toBe(false)
  })

  it('titles cathedrals and basilicas', () => {
    expect(churchTitle({ building: 'cathedral', name: 'St. Monica' })).toBe('Cathedral')
    expect(churchTitle({ name: 'Cathedral of St. Paul' })).toBe('Cathedral')
    expect(churchTitle({ name: 'Basilica of St. Mary' })).toBe('Basilica')
    expect(churchTitle({ name: 'Cathedral Basilica of St. Peter in Chains' })).toBe(
      'Cathedral Basilica',
    )
    expect(churchTitle({ name: 'St. Basil Church' })).toBeUndefined()
    const p = parseOverpass(
      {
        elements: [
          {
            type: 'way',
            id: 7,
            center: { lat: 39.1, lon: -84.5 },
            tags: {
              amenity: 'place_of_worship',
              denomination: 'roman_catholic',
              name: 'Cathedral Basilica of St. Peter in Chains',
            },
          },
        ],
      },
      { lat: 39.1, lon: -84.5 },
    )
    expect(p[0].title).toBe('Cathedral Basilica')
  })

  it('normalizes website tags to http(s) URLs only', () => {
    expect(normalizeWebsite('stexample.test')).toBe('https://stexample.test/')
    expect(normalizeWebsite('http://a.test/x; https://b.test')).toBe('http://a.test/x')
    expect(normalizeWebsite('javascript:alert(1)')).toBeUndefined()
    expect(normalizeWebsite('ftp://a.test')).toBeUndefined()
    expect(normalizeWebsite('https://user:pw@a.test')).toBeUndefined()
    expect(normalizeWebsite(undefined)).toBeUndefined()
  })

  it('maps Overpass elements to parishes, nearest first, skipping unnamed ones', () => {
    const parishes = parseOverpass(OVERPASS, { lat: 40.75, lon: -73.99 })
    expect(parishes.map((p) => p.id)).toEqual(['way-202', 'node-404', 'node-101'])
    const st = parishes[0]
    expect(st).toMatchObject({
      name: 'St. Example',
      address: '1 Main Street, Springfield, NY 10001',
      website: 'https://stexample.test/',
      phone: '+1 555 0100',
      serviceTimes: 'Su 08:00,10:30',
    })
    expect(st.distanceMiles).toBeCloseTo(0.1, 1)
    expect(parishes[1].website).toBeUndefined()
    expect(() => parseOverpass({}, { lat: 0, lon: 0 })).toThrow()
  })

  /** fetch stub that answers by host; records each request's URL and body. */
  function routeFetch(byHost: Record<string, (url: URL) => Response | Promise<Response>>) {
    const calls: { url: string; body?: string; method?: string }[] = []
    const mock = vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      calls.push({ url, body: init?.body ? String(init.body) : undefined, method: init?.method })
      const handler = byHost[new URL(url).hostname]
      if (!handler) throw new TypeError(`no route for ${url}`)
      return handler(new URL(url))
    })
    vi.stubGlobal('fetch', mock)
    return calls
  }
  const htmlError = () =>
    new Response('<html>runtime error</html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html' },
    })
  const reset = () => Promise.reject(new TypeError('fetch failed'))

  const nominatimHit = (over: Record<string, unknown> = {}) => ({
    osm_type: 'way',
    osm_id: 202,
    lat: '40.751',
    lon: '-73.991',
    name: 'St. Example',
    category: 'amenity',
    type: 'place_of_worship',
    address: {
      house_number: '1',
      road: 'Main Street',
      city: 'Springfield',
      'ISO3166-2-lvl4': 'US-NY',
      state: 'New York',
      postcode: '10001',
    },
    extratags: {
      denomination: 'roman_catholic',
      website: 'https://stexample.test/',
      phone: '+1 555 0100',
    },
    ...over,
  })

  beforeEach(async () => {
    setNominatimSpacing(0)
    for (const e of OVERPASS_ENDPOINTS) await cacheDelete(`overpass:down:${new URL(e).hostname}`)
  })

  it('POSTs the query to Overpass with rounded coordinates and caches the result', async () => {
    const calls = routeFetch({ 'overpass-api.de': () => Response.json(OVERPASS) })
    const a = await findParishes(40.751234, -73.991234, 10)
    const b = await findParishes(40.7512, -73.9912, 10)
    expect(a).toEqual(b)
    expect(a.partial).toBeUndefined()
    expect(a.parishes[0].id).toBe('way-202')
    expect(calls).toHaveLength(1)
    expect(calls[0].method).toBe('POST')
    expect(decodeURIComponent(calls[0].body!.replace(/\+/g, ' '))).toContain(
      'around:16093,40.75,-73.99',
    )
  })

  it('tries the next Overpass server after a refused connection or an HTML error page', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const calls = routeFetch({
      'overpass-api.de': reset,
      'overpass.private.coffee': htmlError,
      'maps.mail.ru': () => Response.json(OVERPASS),
    })
    const r = await findParishes(41.11, -74.11, 5)
    expect(r.parishes.map((p) => p.id)).toContain('way-202')
    expect(r.partial).toBeUndefined()
    expect(calls.map((c) => new URL(c.url).hostname)).toEqual([
      'overpass-api.de',
      'overpass.private.coffee',
      'maps.mail.ru',
    ])
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  /** Nominatim answers by search term: `byQuery[q]`, or no hits. */
  const nominatimByQuery =
    (byQuery: Record<string, unknown[] | (() => Response)>) => (url: URL) => {
      const answer = byQuery[url.searchParams.get('q') ?? '']
      if (typeof answer === 'function') return answer()
      return Response.json(answer ?? [])
    }

  it('falls back to broader Nominatim searches when every Overpass server fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const calls = routeFetch({
      'overpass-api.de': reset,
      'overpass.private.coffee': htmlError,
      'maps.mail.ru': () => new Response('Gateway Time-out', { status: 504 }),
      'nominatim.openstreetmap.org': nominatimByQuery({
        'catholic church': [
          nominatimHit({ lat: '42.221', lon: '-75.221' }),
          nominatimHit({
            osm_id: 2,
            name: 'First Baptist',
            extratags: { denomination: 'baptist' },
          }),
          nominatimHit({
            osm_id: 3,
            name: "St. Mary's Catholic Church",
            lat: '42.25',
            lon: '-75.25',
            extratags: {},
          }),
          nominatimHit({ osm_id: 4, name: 'Far Catholic Church', lat: '43.5', extratags: {} }),
        ],
        cathedral: [
          nominatimHit({
            osm_id: 5,
            name: 'Cathedral Basilica of St. Peter',
            lat: '42.23',
            lon: '-75.23',
            extratags: { denomination: 'roman_catholic', building: 'cathedral' },
          }),
          nominatimHit({
            osm_id: 6,
            name: 'Christ Church Cathedral',
            lat: '42.23',
            extratags: { denomination: 'episcopal' },
          }),
          nominatimHit({ osm_id: 7, name: 'St. Luke Cathedral', lat: '42.23', extratags: {} }),
        ],
        church: [
          // Found again by a broader search: listed once.
          nominatimHit({ lat: '42.221', lon: '-75.221' }),
          nominatimHit({
            osm_id: 8,
            name: 'Saint Boniface',
            lat: '42.24',
            lon: '-75.24',
            extratags: { denomination: 'roman_catholic' },
          }),
        ],
        catholic: [
          nominatimHit({
            osm_id: 9,
            name: 'Central Catholic High School',
            category: 'amenity',
            type: 'school',
            extratags: { denomination: 'roman_catholic' },
          }),
        ],
      }),
    })
    const r = await findParishes(42.22, -75.22, 10)
    expect(r.partial).toBe(true)
    expect(r.parishes.map((p) => p.name)).toEqual([
      'St. Example',
      'Cathedral Basilica of St. Peter',
      'Saint Boniface',
      "St. Mary's Catholic Church",
    ])
    expect(r.parishes[0]).toMatchObject({
      address: '1 Main Street, Springfield, NY 10001',
      website: 'https://stexample.test/',
    })
    expect(r.parishes[1].title).toBe('Cathedral Basilica')
    const searches = calls
      .filter((c) => c.url.includes('nominatim'))
      .map((c) => new URL(c.url).searchParams)
    expect(searches.map((q) => q.get('q'))).toEqual([...BACKUP_QUERIES])
    expect(searches.every((q) => q.get('bounded') === '1' && q.get('limit') === '40')).toBe(true)
    expect(warn.mock.calls[0][0]).toMatch(
      /overpass unavailable \(overpass-api.de TypeError; overpass.private.coffee SyntaxError; maps.mail.ru 504\)/,
    )
    warn.mockRestore()
  })

  const downEverywhere = async () => {
    for (const e of OVERPASS_ENDPOINTS)
      await cacheSet(`overpass:down:${new URL(e).hostname}`, true, 600)
  }

  it('skips a backup search that fails and keeps the others', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await downEverywhere()
    routeFetch({
      'nominatim.openstreetmap.org': nominatimByQuery({
        'catholic church': [nominatimHit({ lat: '47.001', lon: '-80.001' })],
        church: () => new Response('<html>Too many requests</html>', { status: 429 }),
      }),
    })
    const r = await findParishes(47.0, -80.0, 5)
    expect(r.parishes.map((p) => p.name)).toEqual(['St. Example'])
    expect(
      warn.mock.calls.some((c) => /backup search "church" failed: nominatim 429/.test(c[0])),
    ).toBe(true)
    warn.mockRestore()
  })

  it('searches each quarter, then each quarter of a quarter, while "catholic church" hits the 40-result cap', async () => {
    const full = Array.from({ length: 40 }, (_, i) =>
      nominatimHit({ osm_id: 1000 + i, lat: '48.001', lon: '-81.001' }),
    )
    const calls = routeFetch({
      'nominatim.openstreetmap.org': nominatimByQuery({ 'catholic church': full }),
    })
    await nominatimSearch({ lat: 48, lon: -81 }, 5)
    const searches = calls.map((c) => new URL(c.url).searchParams)
    const tiles = searches.slice(BACKUP_QUERIES.length)
    expect(tiles.map((q) => q.get('q'))).toEqual(Array(4 + 16).fill('catholic church'))
    const width = (q: URLSearchParams) => {
      const [w, , e] = q.get('viewbox')!.split(',').map(Number)
      return e - w
    }
    expect(width(tiles[0])).toBeCloseTo(width(searches[0]) / 2, 3)
    expect(width(tiles[4])).toBeCloseTo(width(searches[0]) / 4, 3)
  })

  it('lists every church it finds, with no cap at 50', async () => {
    const many = Array.from({ length: 70 }, (_, i) =>
      nominatimHit({
        osm_id: 2000 + i,
        name: `Church ${i}`,
        lat: String(47 + i / 10000),
        lon: '-80',
      }),
    )
    routeFetch({ 'nominatim.openstreetmap.org': nominatimByQuery({ cathedral: many }) })
    expect(await nominatimSearch({ lat: 47, lon: -80 }, 5)).toHaveLength(70)
  })

  it('stops starting backup searches when its time is spent, but always makes the first', async () => {
    const calls = routeFetch({ 'nominatim.openstreetmap.org': nominatimByQuery({}) })
    expect(await nominatimSearch({ lat: 49, lon: -82 }, 5, 0)).toEqual([])
    expect(calls).toHaveLength(1)
  })

  it('starts no more backup searches once the visitor has gone', async () => {
    const left = new AbortController()
    const calls = routeFetch({
      'nominatim.openstreetmap.org': () => {
        left.abort()
        return Response.json([nominatimHit({ lat: '49.501', lon: '-82.501' })])
      },
    })
    const r = await nominatimSearch({ lat: 49.5, lon: -82.5 }, 5, undefined, {
      signal: left.signal,
    })
    expect(calls).toHaveLength(1)
    expect(r.map((p) => p.name)).toEqual(['St. Example'])
  })

  it('passes the visitor leaving on to the backup, and keeps no list cut short by it', async () => {
    for (const e of OVERPASS_ENDPOINTS)
      await cacheSet(`overpass:down:${new URL(e).hostname}`, true, 600)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const left = new AbortController()
    const calls = routeFetch({
      'nominatim.openstreetmap.org': () => {
        left.abort()
        return Response.json([nominatimHit({ lat: '49.601', lon: '-82.601' })])
      },
    })
    const r = await findParishes(49.6, -82.6, 5, undefined, left.signal)
    expect(calls).toHaveLength(1)
    expect(r.partial).toBe(true)
    expect(await cacheGet('parishes:v2:49.6:-82.6:5')).toBeNull()
    for (const e of OVERPASS_ENDPOINTS) await cacheDelete(`overpass:down:${new URL(e).hostname}`)
    warn.mockRestore()
  })

  it('throws when every backup search fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    routeFetch({ 'nominatim.openstreetmap.org': () => new Response('busy', { status: 503 }) })
    await expect(nominatimSearch({ lat: 50, lon: -83 }, 5)).rejects.toThrow('nominatim 503')
    warn.mockRestore()
  })

  it('skips Overpass servers that failed in the last few minutes', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    routeFetch({
      'overpass-api.de': reset,
      'overpass.private.coffee': reset,
      'maps.mail.ru': reset,
      'nominatim.openstreetmap.org': () =>
        Response.json([nominatimHit({ lat: '44.441', lon: '-77.441' })]),
    })
    await findParishes(44.44, -77.44, 5)
    // A different search soon after goes straight to the backup, without waiting on Overpass.
    const calls = routeFetch({
      'nominatim.openstreetmap.org': () =>
        Response.json([nominatimHit({ lat: '45.551', lon: '-78.551' })]),
    })
    const r = await findParishes(45.55, -78.55, 5)
    expect(r.partial).toBe(true)
    expect(new Set(calls.map((c) => new URL(c.url).hostname))).toEqual(
      new Set(['nominatim.openstreetmap.org']),
    )
    expect(warn.mock.calls.at(-1)![0]).toMatch(/overpass-api.de skipped \(failed recently\)/)
    // A server that recovered is tried again once its mark expires.
    await cacheDelete('overpass:down:overpass-api.de')
    const again = routeFetch({ 'overpass-api.de': () => Response.json(OVERPASS) })
    expect((await findParishes(46.66, -79.66, 5)).partial).toBeUndefined()
    expect(again.map((c) => new URL(c.url).hostname)).toEqual(['overpass-api.de'])
    warn.mockRestore()
  })

  it('throws when neither Overpass nor Nominatim answers', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    routeFetch({})
    await expect(findParishes(43.33, -76.33, 5)).rejects.toThrow(/fetch|route/)
    warn.mockRestore()
  })

  it("skips the backup once this hour's site-wide backup runs are used up, and says the list may be partial", async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await cacheSet(`rl:parish:backup:${hourKey()}`, BACKUPS_PER_HOUR, 3600)
    const calls = routeFetch({
      'overpass-api.de': reset,
      'overpass.private.coffee': reset,
      'maps.mail.ru': reset,
      'nominatim.openstreetmap.org': () =>
        Response.json([nominatimHit({ lat: '48.881', lon: '-81.881' })]),
    })
    const r = await findParishes(48.88, -81.88, 5)
    expect(r).toEqual({ parishes: [], partial: true })
    expect(calls.filter((c) => new URL(c.url).hostname === 'nominatim.openstreetmap.org')).toEqual(
      [],
    )
    await cacheDelete(`rl:parish:backup:${hourKey()}`)
    warn.mockRestore()
  })

  it('looks up one church by id with Nominatim, refusing anything that is not a Catholic church', async () => {
    const calls = routeFetch({
      'nominatim.openstreetmap.org': () => Response.json([nominatimHit()]),
    })
    expect(await getParish('way-202')).toMatchObject({
      id: 'way-202',
      name: 'St. Example',
      website: 'https://stexample.test/',
    })
    expect(new URL(calls[0].url).searchParams.get('osm_ids')).toBe('W202')
    routeFetch({
      'nominatim.openstreetmap.org': () =>
        Response.json([nominatimHit({ osm_type: 'node', osm_id: 9, name: 'Cafe', type: 'cafe' })]),
    })
    expect(await getParish('node-9')).toBeNull()
    expect(await getParish('bogus')).toBeNull()
  })

  it('opens a church the backup search lists by its name, and still refuses the others', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const hit = (osm_id: number, name: string, more: Record<string, unknown> = {}) =>
      nominatimHit({
        osm_id,
        name,
        lat: '42.49',
        lon: '-90.64',
        extratags: { religion: 'christian' },
        ...more,
      })
    const listed = hit(301, 'St. Mary Catholic Church')
    const refused = [
      hit(302, 'St. Mary Old Catholic Church', { extratags: { denomination: 'old_catholic' } }),
      hit(303, 'St. Mary Church'),
      hit(304, 'Catholic Charities', { category: 'office', type: 'charity' }),
    ]
    routeFetch({
      'overpass-api.de': reset,
      'overpass.private.coffee': reset,
      'maps.mail.ru': reset,
      'nominatim.openstreetmap.org': (url) => {
        const id = url.searchParams.get('osm_ids')
        const all = [listed, ...refused]
        return Response.json(id ? all.filter((h) => `W${h.osm_id}` === id) : all)
      },
    })
    const { parishes } = await findParishes(42.5, -90.66, 5)
    expect(parishes.map((p) => p.id)).toEqual(['way-301'])
    expect(await getParish('way-301')).toMatchObject({ name: 'St. Mary Catholic Church' })
    for (const h of refused) expect(await getParish(`way-${h.osm_id}`)).toBeNull()
    warn.mockRestore()
  })

  it('uses Overpass for a single church when Nominatim fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    routeFetch({
      'nominatim.openstreetmap.org': () => new Response('rate limited', { status: 429 }),
      'overpass-api.de': () => Response.json({ elements: [OVERPASS.elements[0]] }),
    })
    expect(await getParish('node-101')).toMatchObject({ name: 'Far Church' })
    warn.mockRestore()
  })

  it('maps a Nominatim result to the Overpass shape', () => {
    expect(fromNominatim(nominatimHit())).toMatchObject({
      type: 'way',
      id: 202,
      tags: {
        name: 'St. Example',
        amenity: 'place_of_worship',
        'addr:state': 'NY',
        'addr:city': 'Springfield',
      },
    })
    expect(fromNominatim({ osm_type: 'node' })).toBeNull()
  })

  describe('faster searches', () => {
    /** A fetch stub whose answers can be delayed, and that honours aborts. */
    function slowFetch(
      byHost: Record<string, { after: number; answer: () => Response | Promise<Response> }>,
    ) {
      const calls: { host: string; at: number; aborted?: boolean }[] = []
      const t0 = Date.now()
      vi.stubGlobal(
        'fetch',
        vi.fn((input: unknown, init?: RequestInit) => {
          const url = new URL(String(input))
          const call = { host: url.hostname, at: Date.now() - t0 } as {
            host: string
            at: number
            aborted?: boolean
          }
          calls.push(call)
          const route = byHost[url.hostname]
          if (!route) return Promise.reject(new TypeError(`no route for ${url}`))
          return new Promise<Response>((resolve, reject) => {
            const timer = setTimeout(
              () => void Promise.resolve(route.answer()).then(resolve, reject),
              route.after,
            )
            init?.signal?.addEventListener('abort', () => {
              clearTimeout(timer)
              call.aborted = true
              reject(new DOMException('aborted', 'AbortError'))
            })
          })
        }),
      )
      return calls
    }

    it('starts the next Overpass server when one is slow, and takes the first answer', async () => {
      const calls = slowFetch({
        'overpass-api.de': { after: 4000, answer: () => Response.json({ elements: [] }) },
        'overpass.private.coffee': { after: 10, answer: () => Response.json(OVERPASS) },
      })
      const json = await overpass('[out:json];')
      expect(json.elements).toHaveLength(OVERPASS.elements.length)
      expect(calls.map((c) => c.host)).toEqual(['overpass-api.de', 'overpass.private.coffee'])
      expect(calls[1].at).toBeGreaterThanOrEqual(OVERPASS_STAGGER_MS - 50)
      expect(calls[0].aborted).toBe(true)
      // Aborted because the other answered: not marked down.
      expect(await cacheGet('overpass:down:overpass-api.de')).toBeNull()
    })

    it('starts the backup when Overpass is slow, shows what it finds, and stops it when Overpass answers', async () => {
      setNominatimSpacing(400)
      const calls = slowFetch({
        'overpass-api.de': { after: HEDGE_MS + 1000, answer: () => Response.json(OVERPASS) },
        'overpass.private.coffee': {
          after: 0,
          answer: () => Promise.reject(new TypeError('fetch failed')),
        },
        'maps.mail.ru': { after: 0, answer: () => Promise.reject(new TypeError('fetch failed')) },
        'nominatim.openstreetmap.org': {
          after: 0,
          answer: () => Response.json([nominatimHit({ lat: '40.332', lon: '-73.332' })]),
        },
      })
      const progress: string[][] = []
      // A place no other test has searched, so nothing is cached.
      const r = await findParishes(40.33, -73.33, 10, (ps) => progress.push(ps.map((p) => p.name)))
      expect(r.partial).toBeUndefined()
      // Overpass's list (it has a church the backup never saw), not the backup's.
      expect(r.parishes.map((p) => p.id)).toContain('node-101')
      expect(progress.length).toBeGreaterThan(0)
      expect(progress[0]).toEqual(['St. Example'])
      const searches = calls.filter((c) => c.host === 'nominatim.openstreetmap.org')
      expect(searches.length).toBeGreaterThan(0)
      expect(searches.length).toBeLessThan(BACKUP_QUERIES.length)
      expect(searches[0].at).toBeGreaterThanOrEqual(HEDGE_MS - 50)
    })

    it('reports progress after each backup search that finds more, when Overpass is known to be down', async () => {
      for (const e of OVERPASS_ENDPOINTS)
        await cacheSet(`overpass:down:${new URL(e).hostname}`, true, 600)
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      routeFetch({
        'nominatim.openstreetmap.org': nominatimByQuery({
          'catholic church': [nominatimHit({ lat: '41.552', lon: '-81.552' })],
          cathedral: [
            nominatimHit({
              osm_id: 5,
              name: 'Cathedral Basilica of St. Peter',
              lat: '41.551',
              lon: '-81.551',
              extratags: { denomination: 'roman_catholic' },
            }),
          ],
        }),
      })
      const progress: string[][] = []
      await findParishes(41.55, -81.55, 5, (ps) => progress.push(ps.map((p) => p.name)))
      expect(progress[0]).toEqual(['St. Example'])
      expect(progress[1]).toEqual(['Cathedral Basilica of St. Peter', 'St. Example'])
      // The other searches found nothing new, so the list isn't sent again.
      expect(progress).toHaveLength(2)
      warn.mockRestore()
    })

    const at = (miles: number, i: number) => ({
      id: `node-${i}`,
      name: `Church ${i}`,
      lat: 0,
      lon: 0,
      distanceMiles: miles,
    })

    it('answers from a cached search of the same place at a wider radius', async () => {
      await cacheSet(
        'parishes:v2:51.1:-90.1:25',
        { parishes: [at(1, 1), at(3, 2), at(8, 3), at(12, 4)] },
        60,
      )
      routeFetch({})
      const r = await findParishes(51.1, -90.1, 10)
      expect(r.parishes.map((p) => p.distanceMiles)).toEqual([1, 3, 8])
    })

    it('does not use a list cached before the 50-church limit was dropped', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      await cacheSet(
        'parishes:52.2:-91.2:25',
        { parishes: Array.from({ length: 50 }, (_, i) => at(9, i)) },
        60,
      )
      routeFetch({})
      await expect(findParishes(52.2, -91.2, 10)).rejects.toThrow()
      warn.mockRestore()
    })
  })

  describe('churches OSM maps twice', () => {
    const at = { lat: 39.11, lon: -84.5 }
    // As OSM has them: St. Stephen's building and its grounds; St. Teresa's building and a point beside it.
    const elements = [
      {
        type: 'way',
        id: 305720771,
        center: { lat: 39.1116814, lon: -84.4354403 },
        tags: {
          amenity: 'place_of_worship',
          religion: 'christian',
          denomination: 'catholic',
          name: 'Saint Stephens Roman Catholic Church',
        },
      },
      {
        type: 'way',
        id: 122101700,
        center: { lat: 39.1118058, lon: -84.4352436 },
        tags: {
          amenity: 'place_of_worship',
          building: 'yes',
          denomination: 'catholic',
          name: 'Saint Stephens Roman Catholic Church',
          'addr:street': 'Eastern Avenue',
        },
      },
      {
        type: 'node',
        id: 11392261776,
        lat: 39.117237,
        lon: -84.5988186,
        tags: {
          amenity: 'place_of_worship',
          religion: 'christian',
          name: 'St Teresa of Avila Catholic Church',
        },
      },
      {
        type: 'way',
        id: 81058345,
        center: { lat: 39.1172151, lon: -84.5988923 },
        tags: {
          amenity: 'place_of_worship',
          building: 'church',
          denomination: 'catholic',
          name: 'Saint Teresa of Avila Catholic Church',
          website: 'https://stteresa.test/',
        },
      },
      // Same name, a mile and more away: a different church.
      {
        type: 'way',
        id: 1,
        center: { lat: 39.13, lon: -84.52 },
        tags: {
          amenity: 'place_of_worship',
          denomination: 'catholic',
          name: 'Sacred Heart Church',
        },
      },
      {
        type: 'way',
        id: 2,
        center: { lat: 39.1, lon: -84.55 },
        tags: {
          amenity: 'place_of_worship',
          denomination: 'catholic',
          name: 'Sacred Heart Church',
        },
      },
    ]

    it('matches names whatever the spelling of Saint and the words around it', () => {
      expect(duplicateKey('St Teresa of Avila Catholic Church')).toBe(
        duplicateKey('Saint Teresa of Ávila Church'),
      )
      expect(duplicateKey('St. Stephen Roman Catholic Church')).toBe('stephen')
      expect(duplicateKey('St. Mary')).not.toBe(duplicateKey('St. Martin'))
    })

    it('lists each such church once, keeping the listing with more detail', () => {
      const ps = parseOverpass({ elements }, at)
      expect(ps.map((p) => p.id).sort()).toEqual([
        'way-1',
        'way-122101700',
        'way-2',
        'way-81058345',
      ])
      expect(ps.find((p) => p.id === 'way-81058345')).toMatchObject({
        name: 'Saint Teresa of Avila Catholic Church',
        website: 'https://stteresa.test/',
      })
    })

    it('fills in what the kept listing lacks, but never its website', () => {
      const [p] = mergeDuplicates([
        { id: 'node-1', name: 'St. Rose', lat: 39, lon: -84, website: 'https://strose.test/' },
        {
          id: 'way-2',
          name: 'Saint Rose Church',
          lat: 39.0001,
          lon: -84,
          address: '1 Main St',
          phone: '555',
          title: 'Basilica',
        },
      ])
      expect(p).toMatchObject({
        id: 'node-1',
        website: 'https://strose.test/',
        address: '1 Main St',
        phone: '555',
        title: 'Basilica',
      })
      const [q] = mergeDuplicates([
        { id: 'node-1', name: 'St. Rose', lat: 39, lon: -84 },
        {
          id: 'way-2',
          name: 'Saint Rose Church',
          lat: 39.0001,
          lon: -84,
          website: 'https://other.test/',
        },
      ])
      expect(q).toMatchObject({ id: 'way-2', website: 'https://other.test/' })
    })
  })

  describe('hand-checked churches OSM does not tag as Catholic', () => {
    // St. Monica–St. George, Cincinnati, as OSM maps it now: no denomination, no website.
    const stMonica = {
      type: 'way',
      id: 66985209,
      center: { lat: 39.1284379, lon: -84.5244129 },
      tags: {
        amenity: 'place_of_worship',
        building: 'yes',
        religion: 'christian',
        name: 'Saint Monicas Cathedral',
      },
    }

    it('accepts a listed church however it is tagged, and still refuses other untagged cathedrals', () => {
      expect(isCatholicPlace(stMonica.tags, 'way-66985209')).toBe(true)
      expect(isCatholicPlace(stMonica.tags)).toBe(false)
      expect(isCatholicPlace(stMonica.tags, 'way-1')).toBe(false)
    })

    it('asks Overpass for listed churches by id within the radius', () => {
      expect(radiusQuery(39.13, -84.52, 5)).toContain('way(id:66985209)(around:8047,39.13,-84.52);')
    })

    it('shows the parish name, its other names and its website, without a Cathedral badge', () => {
      const [p] = parseOverpass({ elements: [stMonica] }, { lat: 39.13, lon: -84.52 })
      expect(p).toMatchObject({
        id: 'way-66985209',
        name: 'St. Monica–St. George',
        aka: ['St. Monica Cathedral', 'Uptown Catholic', 'Catholic Bearcat'],
        website: 'https://uptowncatholic.org/',
      })
      expect(p.title).toBeUndefined()
      // A website OSM lists wins over ours.
      const tagged = { ...stMonica, tags: { ...stMonica.tags, website: 'https://example.org/' } }
      expect(parseOverpass({ elements: [tagged] }, { lat: 39.13, lon: -84.52 })[0].website).toBe(
        'https://example.org/',
      )
    })

    describe('a website that is no longer the church’s', () => {
      const OLD = 'https://www.stpeterinchainscathedral.org/'
      const NEW = 'https://cathedralaoc.org/'
      const cathedral = (website: string) => ({
        type: 'way',
        id: 34230640,
        lat: 39.1034226,
        lon: -84.5194701,
        tags: {
          amenity: 'place_of_worship',
          denomination: 'catholic',
          name: 'Cathedral Basilica of Saint Peter in Chains',
          website,
        },
      })
      const at = { lat: 39.1, lon: -84.52 }
      const stored = { id: 'way-34230640', name: 'Cathedral', ...at, website: OLD }

      it('is replaced by the one on our list, with or without www', () => {
        for (const old of [OLD, 'http://stpeterinchainscathedral.org/masstimes']) {
          const [p] = parseOverpass({ elements: [cathedral(old)] }, at)
          expect(p).toMatchObject({ website: NEW, title: 'Cathedral Basilica' })
        }
      })

      it('gives way to OSM again once OSM lists another site', () => {
        const [p] = parseOverpass({ elements: [cathedral('https://example.org/')] }, at)
        expect(p.website).toBe('https://example.org/')
      })

      it('is replaced in answers cached and parishes saved before it was listed', async () => {
        await cacheSet('parishes:v2:39.1:-84.52:5', { parishes: [stored] }, 60)
        await cacheSet('osm:way-34230640', stored, 60)
        expect((await findParishes(39.1, -84.52, 5)).parishes[0].website).toBe(NEW)
        expect((await getParish('way-34230640'))?.website).toBe(NEW)
        expect(parseStored(JSON.stringify(stored))?.website).toBe(NEW)
        await cacheDelete('parishes:v2:39.1:-84.52:5')
        await cacheDelete('osm:way-34230640')
      })

      it('makes cached details stale: their headlines came from the old site', () => {
        const cached: ParishDetails = {
          parish: stored,
          status: 'disabled',
          sources: [],
          news: [],
          checkedAt: '',
        }
        expect(hasOldWebsite(cached)).toBe(true)
        expect(hasOldWebsite({ ...cached, parish: { ...stored, website: NEW } })).toBe(false)
        expect(hasOldWebsite({ ...cached, parish: { ...stored, id: 'way-1' } })).toBe(false)
      })
    })

    it('reads a listed church by id', async () => {
      routeFetch({
        'nominatim.openstreetmap.org': () =>
          Response.json([
            nominatimHit({
              osm_id: 66985209,
              name: 'Saint Monicas Cathedral',
              lat: '39.128',
              lon: '-84.524',
              extratags: { religion: 'christian' },
            }),
          ]),
      })
      expect(await getParish('way-66985209')).toMatchObject({
        name: 'St. Monica–St. George',
        website: 'https://uptowncatholic.org/',
      })
    })

    it('adds listed churches to the backup search when they are within the radius', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      routeFetch({
        'overpass-api.de': reset,
        'overpass.private.coffee': reset,
        'maps.mail.ru': reset,
        'nominatim.openstreetmap.org': () =>
          Response.json([nominatimHit({ lat: '39.14', lon: '-84.51' })]),
      })
      const near = await findParishes(39.13, -84.52, 5)
      expect(near.parishes.map((p) => p.name)).toEqual([
        'St. Monica–St. George',
        'St. Example',
        'Cathedral Basilica of Saint Peter in Chains',
      ])
      routeFetch({ 'nominatim.openstreetmap.org': () => Response.json([]) })
      expect((await findParishes(40.0, -84.52, 5)).parishes).toEqual([])
      warn.mockRestore()
    })
  })
})

describe('safe fetching of parish websites', () => {
  it('blocks private, loopback, link-local and other non-public addresses', () => {
    for (const ip of [
      '127.0.0.1',
      '10.1.2.3',
      '172.16.0.1',
      '192.168.1.1',
      '169.254.169.254',
      '100.64.0.1',
      '0.0.0.0',
      '::1',
      'fe80::1',
      'fd00::1',
      '::ffff:127.0.0.1',
      '::ffff:7f00:1',
      'not-an-ip',
    ]) {
      expect(isBlockedAddress(ip), ip).toBe(true)
    }
    for (const ip of ['93.184.216.34', '8.8.8.8', '2606:4700::1111'])
      expect(isBlockedAddress(ip), ip).toBe(false)
  })

  it('blocks the 6to4 and Teredo ranges, but not ordinary public IPv6', () => {
    for (const ip of ['2002:c000:0204::1', '2002:7f00:1::1', '2001:0:4136:e378::1', '2001::1'])
      expect(isBlockedAddress(ip), ip).toBe(true)
    for (const ip of ['2606:4700::1111', '2001:4860:4860::8888', '2a00:1450:4001::200e'])
      expect(isBlockedAddress(ip), ip).toBe(false)
  })

  it('accepts only plain http(s) URLs to public hosts', () => {
    expect(checkUrl('https://stexample.test/mass')).not.toBeNull()
    expect(checkUrl('http://stexample.test:80/')).not.toBeNull()
    for (const bad of [
      'file:///etc/passwd',
      'ftp://stexample.test',
      'https://user:pw@stexample.test',
      'https://stexample.test:8080/',
      'http://localhost/',
      'http://127.0.0.1/',
      'http://[::1]/',
      'http://169.254.169.254/latest/meta-data',
      'http://printer.local/',
      'not a url',
    ]) {
      expect(checkUrl(bad), bad).toBeNull()
    }
  })

  it('refuses a hostname that resolves to any internal address', async () => {
    const lookup = (addresses: { address: string; family: number }[]) =>
      new Promise<{ err: Error | null; result: unknown }>((resolve) =>
        guardedLookup((_h, cb) => cb(null, addresses))('site.test', { all: true }, ((
          err: Error | null,
          result: unknown,
        ) => resolve({ err, result })) as never),
      )
    expect((await lookup([{ address: '93.184.216.34', family: 4 }])).err).toBeNull()
    expect(
      (
        await lookup([
          { address: '93.184.216.34', family: 4 },
          { address: '10.0.0.1', family: 4 },
        ])
      ).err?.message,
    ).toMatch(/blocked/)
    expect((await lookup([])).err).not.toBeNull()
  })

  it('follows a few redirects, checking each one', async () => {
    const site = fakeSite({
      'https://a.test/': {
        status: 301,
        location: 'https://www.a.test/',
        contentType: '',
        body: '',
      },
      'https://www.a.test/': html('<p>hello</p>'),
      'https://evil.test/': {
        status: 302,
        location: 'http://127.0.0.1/admin',
        contentType: '',
        body: '',
      },
      'https://loop.test/': { status: 302, location: '/', contentType: '', body: '' },
      'https://pdf.test/': { status: 200, contentType: 'application/pdf', body: '%PDF' },
    })
    expect(await safeFetch('https://a.test/', { get: site.get })).toMatchObject({
      url: 'https://www.a.test/',
      body: '<p>hello</p>',
    })
    expect(await safeFetch('https://evil.test/', { get: site.get })).toBeNull()
    expect(site.requested).not.toContain('http://127.0.0.1/admin')
    expect(await safeFetch('https://loop.test/', { get: site.get })).toBeNull()
    expect(site.requested.filter((u) => u === 'https://loop.test/')).toHaveLength(4)
    expect(await safeFetch('https://pdf.test/', { get: site.get })).toBeNull()
    expect(await safeFetch('https://missing.test/', { get: site.get })).toBeNull()
  })
})

describe('the HTTP getter', () => {
  // A local server stands in for a parish site. The real address guard refuses it (loopback);
  // the other tests swap in a lookup that allows it, to exercise decompression and limits.
  async function withServer(handler: http.RequestListener, run: (base: string) => Promise<void>) {
    const server = http.createServer(handler)
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
    try {
      await run(`http://parish.test:${(server.address() as AddressInfo).port}`)
    } finally {
      server.closeAllConnections()
      await new Promise((r) => server.close(r))
    }
  }
  const loopback = ((_h: string, opts: { all?: boolean }, cb: (...a: unknown[]) => void) =>
    opts?.all ? cb(null, [{ address: '127.0.0.1', family: 4 }]) : cb(null, '127.0.0.1', 4)) as never

  it('refuses to connect to a loopback address', async () => {
    await withServer(
      (_req, res) => res.end('secret'),
      async (base) => {
        const port = new URL(base).port
        await expect(nodeGet(new URL(`http://localhost:${port}/`), 'text/html')).rejects.toThrow(
          /blocked/,
        )
      },
    )
  })

  it('decompresses gzip, sends our User-Agent and reports redirects', async () => {
    let ua = ''
    await withServer(
      (req, res) => {
        ua = String(req.headers['user-agent'])
        if (req.url === '/old') {
          res.writeHead(301, { Location: '/new' })
          return res.end()
        }
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Encoding': 'gzip',
        })
        res.end(zlib.gzipSync('<p>Messe à 9h</p>'))
      },
      async (base) => {
        const get = createGetter({ lookup: loopback })
        expect(await get(new URL(`${base}/`), 'text/html')).toMatchObject({
          status: 200,
          body: '<p>Messe à 9h</p>',
        })
        expect(await get(new URL(`${base}/old`), 'text/html')).toMatchObject({
          status: 301,
          location: '/new',
        })
        expect(ua).toMatch(/CatholicDailyHub/)
      },
    )
  })

  it('stops reading at the size cap and gives up on a slow server', async () => {
    await withServer(
      (req, res) => {
        if (req.url === '/slow') return // never answers
        res.writeHead(200, { 'Content-Type': 'text/html' })
        res.end('x'.repeat(MAX_BYTES + 50_000))
      },
      async (base) => {
        const get = createGetter({ lookup: loopback, timeoutMs: 300 })
        expect((await get(new URL(`${base}/big`), 'text/html')).body.length).toBe(MAX_BYTES)
        await expect(get(new URL(`${base}/slow`), 'text/html')).rejects.toThrow(/timeout/)
      },
    )
  })
})

describe('robots.txt', () => {
  const txt = `
User-agent: *
Disallow: /private/
Allow: /private/mass-times

User-agent: BadBot
Disallow: /
`
  it('applies the * group with longest-match rules', () => {
    expect(robotsAllows(txt, '/mass-times')).toBe(true)
    expect(robotsAllows(txt, '/private/x')).toBe(false)
    expect(robotsAllows(txt, '/private/mass-times')).toBe(true)
    expect(robotsAllows('', '/anything')).toBe(true)
  })
  it('prefers a group naming us, and understands wildcards', () => {
    const ours = `User-agent: *\nDisallow:\n\nUser-agent: CatholicDailyHub\nDisallow: /*.php$\n`
    expect(robotsAllows(ours, '/index.php')).toBe(false)
    expect(robotsAllows(ours, '/index.php?x=1')).toBe(true)
    expect(robotsAllows('User-agent: *\nDisallow: /', '/')).toBe(false)
  })

  const blocks = (rule: string, path: string) =>
    !robotsAllows(`User-agent: *\nDisallow: ${rule}`, path)

  it('matches prefixes, wildcards and the end anchor', () => {
    expect(blocks('/private', '/private/x')).toBe(true)
    expect(blocks('/private', '/a/private')).toBe(false)
    expect(blocks('/a*/z', '/abc/z')).toBe(true)
    expect(blocks('/a*/z', '/abc/y')).toBe(false)
    expect(blocks('/a*', '/abc')).toBe(true)
    expect(blocks('/a*$', '/abc')).toBe(true)
    expect(blocks('/a$', '/a')).toBe(true)
    expect(blocks('/a$', '/ab')).toBe(false)
    expect(blocks('/*.php$', '/a.php/b.php')).toBe(true)
    // The last piece can't overlap the ones before it.
    expect(blocks('/ab*b$', '/ab')).toBe(false)
    expect(blocks('/ab*b$', '/abb')).toBe(true)
    // Regular expression characters are plain text.
    expect(blocks('/a.c', '/abc')).toBe(false)
  })

  it('prefers Allow when an Allow and a Disallow rule are equally long', () => {
    expect(robotsAllows('User-agent: *\nDisallow: /a*\nAllow: /ab', '/abc')).toBe(true)
  })

  it('ignores rules too long to be real', () => {
    const long = `/${'a'.repeat(600)}`
    expect(blocks(long, long)).toBe(false)
  })

  it('reads any file quickly', () => {
    const timed = (txt: string, path: string) => {
      const start = performance.now()
      robotsAllows(txt, path)
      return performance.now() - start
    }
    const rule = `User-agent: *\nDisallow: /${'*a'.repeat(4)}b`
    expect(timed(rule, `/${'a'.repeat(200)}`)).toBeLessThan(50)
    const line = `User-agent: *\nDisallow:${' '.repeat(20_000)}y\u2028z`
    expect(timed(line, '/')).toBeLessThan(50)
  })
})

describe('reading parish pages', () => {
  it('keeps visible text, one block per line, and drops scripts and styles', () => {
    const text = htmlToText(HOME)
    expect(text).toContain('Welcome to St. Example')
    expect(text).toContain('A parish family since 1900.')
    expect(text).toContain('Weekend Masses: Sat 5:00 PM, Sun 8:00 AM & 10:30 AM')
    expect(text).not.toMatch(/tracking|console|color: red/)
    expect(htmlToText(HOME, 40).length).toBeLessThanOrEqual(40)
  })

  it('finds same-site schedule pages, best first', () => {
    expect(findScheduleLinks(HOME, 'https://stexample.test/')).toEqual([
      'https://stexample.test/mass-times',
      'https://stexample.test/sacraments/reconciliation',
    ])
  })

  it('still scores a link with a bad percent sign', () => {
    const page = '<a href="/100%-mass-times">Mass Times</a>'
    expect(findScheduleLinks(page, 'https://stexample.test/')).toEqual([
      'https://stexample.test/100%-mass-times',
    ])
  })

  it('finds the bulletin and the news feed', () => {
    expect(findBulletinLink(HOME, 'https://stexample.test/')).toBe(
      'https://bulletins.example.org/st-example/2026-12-13.pdf',
    )
    expect(findFeedLink(HOME, 'https://stexample.test/')).toBe('https://stexample.test/news/feed/')
    expect(findFeedLink('<html><link href="/wp-content/x.css"></html>', 'https://wp.test/')).toBe(
      'https://wp.test/feed/',
    )
    expect(findFeedLink('<html></html>', 'https://plain.test/')).toBeUndefined()
  })
})

describe('schedule cleanup', () => {
  it('normalizes times', () => {
    expect(normalizeTime('7:30')).toBe('07:30')
    expect(normalizeTime('19:05')).toBe('19:05')
    expect(normalizeTime('24:00')).toBeNull()
    expect(normalizeTime('7:30 PM')).toBeNull()
    expect(normalizeTime(null)).toBeNull()
  })

  it('drops bad times and duplicates and sorts by day and time', () => {
    const s = cleanSchedule(modelOutput)
    expect(
      s.masses.map(
        (m) => `${m.day} ${m.time}${m.vigil ? ' vigil' : ''}${m.language ? ` ${m.language}` : ''}`,
      ),
    ).toEqual([
      'Sunday 08:00',
      'Sunday 10:30',
      'Sunday 13:00 Spanish',
      'Monday 07:00',
      'Saturday 17:00 vigil',
    ])
    expect(s.confessions).toEqual([
      { day: 'Saturday', start: '15:30', end: '16:30', note: undefined },
    ])
    expect(s.confessionNote).toBe('Or by appointment')
  })

  it('keeps a vigil flag only on Saturday and trims long notes', () => {
    const s = cleanSchedule({
      ...modelOutput,
      masses: [
        { day: 'Friday', time: '18:00', vigil: true, language: null, note: 'x'.repeat(500) },
      ],
    })
    expect(s.masses[0].vigil).toBe(false)
    expect(s.masses[0].note!.length).toBeLessThanOrEqual(120)
  })
})

describe('extraction with Claude', () => {
  const pages = [{ url: 'https://stexample.test/mass-times', text: 'Sunday: 8:00 AM' }]

  it('returns a cleaned schedule from the structured output', async () => {
    const { client, parse } = fakeClient({ parsed_output: modelOutput })
    setExtractionClient(client)
    const res = await extractSchedule('St. Example', pages)
    expect('schedule' in res && res.schedule.masses).toHaveLength(5)
    const params = (parse.mock.calls[0] as unknown[])[0] as Record<string, unknown>
    expect(params.model).toBe('claude-haiku-5-5')
    expect(params.output_config).toMatchObject({ effort: 'low', format: { type: 'json_schema' } })
    expect((params.messages as { content: string }[])[0].content).toContain(
      '<page url="https://stexample.test/mass-times">',
    )
  })

  it('treats refusals, truncation, empty answers and API errors as unreadable', async () => {
    setExtractionClient(fakeClient({ stop_reason: 'refusal' }).client)
    expect(await extractSchedule('x', pages)).toEqual({ error: 'refusal' })
    setExtractionClient(fakeClient({ stop_reason: 'max_tokens' }).client)
    expect(await extractSchedule('x', pages)).toEqual({ error: 'truncated' })
    setExtractionClient(
      fakeClient({ parsed_output: { ...modelOutput, masses: [], confessions: [] } }).client,
    )
    expect(await extractSchedule('x', pages)).toEqual({ error: 'empty' })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    setExtractionClient(fakeClient(new Error('boom')).client)
    expect(await extractSchedule('x', pages)).toEqual({ error: 'api' })
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })

  it('does nothing without an API key', async () => {
    setExtractionClient(null)
    expect(await extractSchedule('x', pages)).toEqual({ error: 'no-client' })
  })

  it('caps extractions per hour', async () => {
    const hour = new Date('2031-01-01T05:10:00Z')
    for (let i = 0; i < EXTRACTIONS_PER_HOUR; i++) expect(await takeBudget(hour)).toBe(true)
    expect(await takeBudget(hour)).toBe(false)
    expect(await takeBudget(new Date('2031-01-01T06:10:00Z'))).toBe(true)
  })

  it('lets exactly the hourly cap through when calls arrive together', async () => {
    const hour = new Date('2032-03-03T10:10:00Z')
    const results = await Promise.all(
      Array.from({ length: EXTRACTIONS_PER_HOUR + 50 }, () => takeBudget(hour)),
    )
    expect(results.filter(Boolean)).toHaveLength(EXTRACTIONS_PER_HOUR)
  })
})

describe('parish details', () => {
  const parish: Parish = {
    id: 'way-202',
    name: 'St. Example',
    lat: 40.75,
    lon: -73.99,
    website: 'https://stexample.test/',
  }
  const sitePages = {
    'https://stexample.test/': html(HOME),
    'https://stexample.test/mass-times': html(SCHEDULE),
    'https://stexample.test/news/feed/': {
      status: 200,
      contentType: 'application/rss+xml',
      body: FEED,
    },
  }

  // Paid AI is off on the site; these tests keep its code working.
  beforeEach(() => {
    features.sources.parishSchedules = true
  })
  afterEach(() => {
    features.sources.parishSchedules = false
  })

  it('reads the schedule pages, bulletin and news headlines', async () => {
    const { client, parse } = fakeClient({ parsed_output: modelOutput })
    setExtractionClient(client)
    const site = fakeSite(sitePages)
    const d = await readParishSite(parish, site.get)
    expect(d).toMatchObject({ status: 'ok', method: 'ai' })
    expect(d.schedule?.masses.length).toBe(5)
    expect(d.sources).toEqual(['https://stexample.test/mass-times', 'https://stexample.test/'])
    expect(d.bulletinUrl).toBe('https://bulletins.example.org/st-example/2026-12-13.pdf')
    expect(d.news.map((n) => n.title)).toEqual([
      'Christmas Mass schedule',
      'Advent penance service',
    ])
    expect(JSON.stringify(d.news)).not.toContain('Full text')
    // Only the parish's own site was fetched (plus its robots.txt): never the bulletin host or other links.
    expect(site.requested.every((u) => u.startsWith('https://stexample.test/'))).toBe(true)
    expect(site.requested).toContain('https://stexample.test/robots.txt')
    const sent = JSON.stringify((parse.mock.calls[0] as unknown[])[0])
    expect(sent).toContain('Saturday Vigil: 5:00 PM')
  })

  it('reads a site that has a malformed link', async () => {
    setExtractionClient(null)
    const site = fakeSite({
      'https://badlink.test/': html('<p>Welcome</p><a href="/100%-mass-times">Mass Times</a>'),
    })
    const d = await readParishSite({ ...parish, website: 'https://badlink.test/' }, site.get)
    expect(d.status).toBe('disabled')
    expect(site.requested).toContain('https://badlink.test/100%-mass-times')
  })

  it('respects robots.txt', async () => {
    setExtractionClient(fakeClient({ parsed_output: modelOutput }).client)
    const site = fakeSite({
      'https://blocked.test/robots.txt': {
        status: 200,
        contentType: 'text/plain',
        body: 'User-agent: *\nDisallow: /',
      },
      'https://blocked.test/': html(HOME),
    })
    const d = await readParishSite({ ...parish, website: 'https://blocked.test/' }, site.get)
    expect(d.status).toBe('unreachable')
    expect(site.requested).toEqual(['https://blocked.test/robots.txt'])
  })

  it('without an API key, reads the times by pattern matching', async () => {
    setExtractionClient(null)
    const site = fakeSite({ ...sitePages, 'https://stexample.test/': html(HOME) })
    const d = await readParishSite(parish, site.get)
    expect(d).toMatchObject({ status: 'ok', method: 'rules' })
    expect(d.schedule?.confidence).not.toBe('high')
    expect(
      d.schedule?.masses.map(
        (m) => `${m.day} ${m.time}${m.vigil ? ' vigil' : ''}${m.language ? ` ${m.language}` : ''}`,
      ),
    ).toEqual([
      'Sunday 08:00',
      'Sunday 10:30',
      'Sunday 13:00 Spanish',
      'Monday 07:00',
      'Tuesday 07:00',
      'Wednesday 07:00',
      'Thursday 07:00',
      'Friday 07:00',
      'Saturday 17:00 vigil',
    ])
    expect(d.schedule?.confessions).toEqual([
      { day: 'Saturday', start: '15:30', end: '16:30', note: undefined },
    ])
    expect(d.bulletinUrl).toBeDefined()
    expect(d.news).toHaveLength(2)
  })

  it('never asks Claude while parishSchedules is off, even with a key', async () => {
    features.sources.parishSchedules = false
    const { client, parse } = fakeClient({ parsed_output: modelOutput })
    setExtractionClient(client)
    const d = await readParishSite(parish, fakeSite(sitePages).get)
    expect(d).toMatchObject({ status: 'ok', method: 'rules' })
    expect(parse).not.toHaveBeenCalled()
  })

  it('without an API key or a readable schedule, still gives the parish, bulletin and news', async () => {
    setExtractionClient(null)
    const d = await readParishSite(
      { ...parish, website: 'https://nokey.test/' },
      fakeSite({
        'https://nokey.test/': html('<p>Welcome</p><a href="/bulletin.pdf">Bulletin</a>'),
      }).get,
    )
    expect(d.status).toBe('disabled')
    expect(d.bulletinUrl).toBe('https://nokey.test/bulletin.pdf')
    expect(d.schedule).toBeUndefined()
  })

  it('falls back to pattern matching when Claude cannot read the pages', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    setExtractionClient(fakeClient(new Error('overloaded')).client)
    const d = await readParishSite(parish, fakeSite(sitePages).get)
    expect(d).toMatchObject({ status: 'ok', method: 'rules' })
    warn.mockRestore()
  })

  it('handles a church without a website, and an extraction that finds nothing', async () => {
    expect((await readParishSite({ ...parish, website: undefined })).status).toBe('no-website')
    setExtractionClient(
      fakeClient({ parsed_output: { ...modelOutput, masses: [], confessions: [] } }).client,
    )
    const d = await readParishSite(
      { ...parish, website: 'https://empty.test/' },
      fakeSite({ 'https://empty.test/': html('<p>Welcome</p>') }).get,
    )
    expect(d.status).toBe('unreadable')
  })

  it('rejects ids that are not OSM elements without any request', async () => {
    expect(await getParishDetails('http://127.0.0.1')).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })
})

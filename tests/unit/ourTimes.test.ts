import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TimesChurch } from '@/lib/parishes/timesTable'
import type { ParishDetails } from '@/lib/parishes/types'

vi.mock('@/data/times/cincinnati.json', () => {
  const church = (id: string, extra: Partial<TimesChurch>): TimesChurch => ({
    id,
    name: `St. ${id}`,
    town: 'Cincinnati',
    region: 'South',
    address: '1 Main St',
    lat: 39.1,
    lon: -84.5,
    website: `https://${id}.example.org/`,
    ...extra,
  })
  return {
    default: [
      church('ann', {
        osm: ['way-1', 'node-2'],
        source: 'https://ann.example.org/mass',
        confessionSource: 'https://ann.example.org/confession',
        checked: '2026-12-24',
        masses: [{ day: 'Sunday', time: '09:00', vigil: false }],
        confessions: [{ day: 'Saturday', start: '16:00' }],
        confessionNote: 'Or by appointment',
        note: 'Mass is in the school gym.',
      }),
      church('bede', { osm: ['way-3'], noTimes: 'blocked' }),
      church('cyril', {
        osm: ['way-4'],
        noTimes: 'nosite',
        website: 'https://diocese.example.org/parishes',
      }),
    ],
  }
})

import { publishTimes } from '@/lib/contribute/times'
import { getParishDetails } from '@/lib/parishes/details'
import { withOurTimes } from '@/lib/parishes/ourTimes'
import * as store from '@/lib/store'
import { cacheSet } from '@/lib/utils/cache'

/** What the automatic reading gave: other times, on purpose. */
const automatic = (id: string, extra: Partial<ParishDetails> = {}): ParishDetails => ({
  parish: { id, name: 'St. Someone', lat: 39.1, lon: -84.5, website: 'https://osm.example.org/' },
  status: 'ok',
  method: 'rules',
  schedule: {
    masses: [{ day: 'Sunday', time: '11:11', vigil: false }],
    confessions: [],
    holyDayMasses: [{ time: '19:00' }],
    adoration: 'Fridays',
    confidence: 'medium',
  },
  sources: ['https://osm.example.org/'],
  bulletinUrl: 'https://osm.example.org/bulletin.pdf',
  news: [{ title: 'Fish fry', link: 'https://osm.example.org/fish', source: 'St. Someone' }],
  checkedAt: '2026-12-30T12:00:00.000Z',
  ...extra,
})
const noWebsite = (id: string) =>
  automatic(id, {
    parish: { id, name: 'St. Someone', lat: 39.1, lon: -84.5 },
    status: 'no-website',
    method: undefined,
    schedule: undefined,
    sources: [],
    bulletinUrl: undefined,
    news: [],
  })

beforeEach(() => {
  store.clearMemoryStore()
  for (const name of [
    'UPSTASH_REDIS_REST_URL',
    'UPSTASH_REDIS_REST_TOKEN',
    'KV_REST_API_URL',
    'KV_REST_API_TOKEN',
  ])
    vi.stubEnv(name, '')
})

describe('withOurTimes', () => {
  it('shows the times read by hand and none of the automatic ones, under each of its ids', async () => {
    for (const id of ['way-1', 'node-2']) {
      const got = await withOurTimes(automatic(id))
      expect(got).toMatchObject({
        status: 'ok',
        method: 'hand',
        ours: { checked: '2026-12-24', note: 'Mass is in the school gym.' },
        sources: ['https://ann.example.org/mass', 'https://ann.example.org/confession'],
      })
      expect(got.schedule).toEqual({
        masses: [{ day: 'Sunday', time: '09:00', vigil: false }],
        confessions: [{ day: 'Saturday', start: '16:00' }],
        confessionNote: 'Or by appointment',
        holyDayMasses: [],
        confidence: 'high',
      })
      // The parish's own news and bulletin stay.
      expect(got.news).toHaveLength(1)
      expect(got.bulletinUrl).toBe('https://osm.example.org/bulletin.pdf')
      expect(got.parish.website).toBe('https://osm.example.org/')
    }
  })

  it('shows them, and our link, when OpenStreetMap has no website', async () => {
    const got = await withOurTimes(noWebsite('way-1'))
    expect(got).toMatchObject({ status: 'ok', method: 'hand' })
    expect(got.parish.website).toBe('https://ann.example.org/')
  })

  it('puts them over a saved copy of the automatic ones, so a correction shows at once', async () => {
    await cacheSet('parish:details:way-1', automatic('way-1'), 60)
    expect(await getParishDetails('way-1')).toMatchObject({
      method: 'hand',
      schedule: { masses: [{ day: 'Sunday', time: '09:00' }] },
    })
    await cacheSet('parish:details:way-99', automatic('way-99'), 60)
    expect(await getParishDetails('way-99')).toEqual(automatic('way-99'))
  })

  it('leaves every other church as it is', async () => {
    const details = automatic('way-99')
    expect(await withOurTimes(details)).toBe(details)
  })

  it('says why when we have no times either', async () => {
    const blocked = await withOurTimes(noWebsite('way-3'))
    expect(blocked).toMatchObject({ status: 'unreachable' })
    expect(blocked.parish.website).toBe('https://bede.example.org/')
    expect(blocked.schedule).toBeUndefined()
    // Its diocese's directory isn't the parish's website.
    const none = await withOurTimes(noWebsite('way-4'))
    expect(none).toMatchObject({ status: 'no-website' })
    expect(none.parish.website).toBeUndefined()
    // An automatic reading, where there is one, stays marked as such.
    expect(await withOurTimes(automatic('way-3'))).toMatchObject({ status: 'ok', method: 'rules' })
  })

  it('shows the times a member sent in once they are approved, and ours if the database is down', async () => {
    await publishTimes(
      {
        kind: 'times',
        church: 'bede',
        masses: [{ day: 'Sunday', time: '10:30' }],
        confessions: [],
        source: 'https://bede.example.org/bulletin',
      } as unknown as Parameters<typeof publishTimes>[0],
      '2026-12-29',
    )
    expect(await withOurTimes(noWebsite('way-3'))).toMatchObject({
      status: 'ok',
      method: 'hand',
      schedule: { masses: [{ day: 'Sunday', time: '10:30' }] },
      ours: { checked: '2026-12-29', sentIn: true },
      sources: ['https://bede.example.org/bulletin'],
    })
    vi.spyOn(store, 'storeGet').mockRejectedValue(new store.StoreUnavailable())
    expect(await withOurTimes(automatic('way-1'))).toMatchObject({ method: 'hand' })
  })
})

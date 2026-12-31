// @vitest-environment node
import { readdirSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as account from '@/app/api/account/route'
import * as signin from '@/app/api/account/signin/route'
import * as counter from '@/app/api/count/route'
import * as owner from '@/app/api/owner/analytics/route'
import { createAccount } from '@/lib/accounts/accounts'
import { sourceOf } from '@/lib/analytics/client'
import { count, countsFor, countSearch, MOST_A_DAY, resetSpent } from '@/lib/analytics/counts'
import { pageId, pageName } from '@/lib/analytics/pages'
import { analyticsView, daysOf, type AnalyticsView, type Counts } from '@/lib/analytics/view'
import { DIOCESES, type DioceseSlug, type TimesChurch } from '@/lib/parishes/timesTable'
import * as store from '@/lib/store'
import { toISODate, todayInZone } from '@/lib/utils/date'

const HOST = 'hub.example'
const PASSWORD = 'candle river window'
const CHROME = 'Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0.0.0 Safari/537.36'
let ip = 0
type Options = { cookie?: string; origin?: string; from?: string; agent?: string }
function request(method: string, body?: unknown, o: Options = {}, path = '/api') {
  return new Request(`https://${HOST}${path}`, {
    method,
    headers: {
      host: HOST,
      origin: o.origin ?? `https://${HOST}`,
      'x-real-ip': o.from ?? `a-${++ip}`,
      'user-agent': o.agent ?? CHROME,
      ...(o.cookie ? { cookie: o.cookie } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}
const today = () => toISODate(todayInZone())
const counted = async () => (await countsFor([today()]))[0]
const post = (body: unknown, options?: Options) => counter.POST(request('POST', body, options))
const signIn = async (who: string) =>
  (
    (await signin.POST(request('POST', { who, password: PASSWORD }))).headers.get('set-cookie') ??
    ''
  ).split(';')[0]

beforeEach(() => {
  store.clearMemoryStore()
  resetSpent()
  for (const name of ['UPSTASH_REDIS_REST_URL', 'KV_REST_API_URL', 'OWNER_USERNAME'])
    vi.stubEnv(name, '')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('what a page is counted under', () => {
  it('is its section, never the address itself', () => {
    expect(pageId('/')).toBe('today')
    expect(pageId('/calendar/2026/12/25')).toBe('calendar')
    expect(pageId('/bible/genesis/3')).toBe('bible')
    expect(pageId('/parishes')).toBe('parishes')
    expect(pageId('/parishes/times')).toBe('parishes/times')
    expect(pageId('/parishes/times/ohio')).toBe('parishes/times/ohio')
    expect(pageName('parishes/times/west-virginia')).toBe('Mass times: West Virginia')
    expect(pageName('today')).toBe('Today')
  })

  it('leaves out the owner’s pages and anything that isn’t ours', () => {
    for (const path of ['/owner', '/owner/analytics', '/wp-admin', '/toString', '/offline'])
      expect(pageId(path), path).toBeNull()
    expect(pageId('/parishes/times/atlantis')).toBeNull()
  })

  it('has a name for every section of the site', () => {
    const notPages = ['api', 'feed.xml', 'health', 'offline', 'owner', 'ping', 'serwist']
    const sections = readdirSync('app', { withFileTypes: true })
      .filter((f) => f.isDirectory() && !notPages.includes(f.name))
      .map((f) => f.name)
    expect(sections.length).toBeGreaterThan(15)
    for (const name of sections) {
      expect(pageId(`/${name}`), name).toBe(name)
      expect(pageName(name), name).not.toBe(name)
    }
  })
})

it('tells roughly where a visit came from, and sends no address', () => {
  const from = (referrer: string) => sourceOf(referrer, HOST)
  expect(from('')).toBe('direct')
  expect(from(`https://${HOST}/quiz`)).toBe('direct')
  expect(from('https://www.google.com/')).toBe('google')
  expect(from('https://www.google.co.uk/search?q=x')).toBe('google')
  expect(from('https://duckduckgo.com/')).toBe('search')
  expect(from('https://l.facebook.com/l.php')).toBe('social')
  expect(from('https://t.co/abc')).toBe('social')
  expect(from('https://parish.example.org/links')).toBe('site')
  expect(from('https://notgoogle.example/')).toBe('site')
})

describe('POST /api/count', () => {
  it('adds a page, and a visit with its first page', async () => {
    const res = await post({ page: '/quiz', visit: { from: 'google', screen: 'phone' } })
    expect(res.status).toBe(204)
    await post({ page: '/quiz' })
    await post({ page: '/nowhere' })
    expect(await counted()).toEqual({ 'page|quiz': 2, 'visit|google|phone': 1 })
  })

  it('counts a church by our id or OpenStreetMap’s, and any other without its id', async () => {
    const { allChurches } = await import('@/lib/parishes/timesData')
    const church = (await allChurches()).find((c) => c.osm?.length)!
    await post({ church: church.id })
    await post({ church: church.osm![0] })
    await post({ church: 'node-1' })
    expect(await counted()).toEqual({ [`church|${church.id}`]: 2, 'church|other': 1 })
  })

  it('refuses other sites and anything unexpected, and leaves out programs', async () => {
    expect((await post({ page: '/quiz' }, { origin: 'https://evil.example' })).status).toBe(403)
    expect((await post({ page: 'quiz' })).status).toBe(400)
    const odd = { page: '/quiz', visit: { from: 'my name', screen: 'phone' } }
    expect((await post(odd)).status).toBe(400)
    expect((await post({ page: '/quiz' }, { agent: 'Googlebot/2.1' })).status).toBe(204)
    expect(await counted()).toEqual({})
  })

  it('stops counting one address that sends far too many', async () => {
    for (let i = 0; i < 120; i++) await post({ page: '/quiz' }, { from: 'busy' })
    expect(await counted()).toEqual({ 'page|quiz': 100 })
  })
})

describe('count', () => {
  it('stops at a daily cap, so the free database is never used up', async () => {
    const add = vi.spyOn(store, 'countUp').mockResolvedValue()
    for (let i = 0; i < MOST_A_DAY + 10; i++) await count('page|quiz')
    expect(add).toHaveBeenCalledTimes(MOST_A_DAY)
  })

  it('never fails the page it counts', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    await expect(count('page|quiz')).resolves.toBeUndefined()
    expect((await post({ page: '/quiz' })).status).toBe(204)
  })
})

describe('a parish search', () => {
  const search = (cookie?: string) => request('POST', {}, { cookie })

  it('is counted under its diocese, without the place', async () => {
    await countSearch(search(), 'place', { lat: 39.1, lon: -84.51 }, 10)
    await countSearch(search(), 'near', { lat: 37.77, lon: -122.42 }, 10)
    await countSearch(search(), 'none')
    expect(await counted()).toEqual({
      'search|place': 1,
      'area|cincinnati': 1,
      'search|near': 1,
      'area|elsewhere': 1,
      'search|none': 1,
    })
  })

  it('by the owner isn’t counted, though a member’s is', async () => {
    for (const username of ['Keeper', 'Agnes'])
      await createAccount({ username, email: `${username}@example.com`, password: PASSWORD })
    vi.stubEnv('OWNER_USERNAME', 'keeper')
    await countSearch(search(await signIn('Keeper')), 'none')
    expect(await counted()).toEqual({})
    await countSearch(search(await signIn('Agnes')), 'none')
    expect(await counted()).toEqual({ 'do|sign-in': 1, 'search|none': 1 })
  })
})

describe('GET /api/owner/analytics', () => {
  const get = (cookie?: string, days = 30) =>
    owner.GET(request('GET', undefined, { cookie }, `/api/owner/analytics?days=${days}`))

  it('answers the owner and nobody else', async () => {
    expect((await get()).status).toBe(403)
    const made = await account.POST(
      request('POST', {
        username: 'Agnes',
        email: 'agnes@example.com',
        password: PASSWORD,
        over13: true,
      }),
    )
    const member = (made.headers.get('set-cookie') ?? '').split(';')[0]
    vi.stubEnv('OWNER_USERNAME', 'Keeper')
    const refused = await get(member)
    expect(refused.status).toBe(403)
    expect(Object.keys(await refused.json())).toEqual(['error'])

    vi.stubEnv('OWNER_USERNAME', '')
    await createAccount({ username: 'keeper', email: 'k@example.com', password: PASSWORD })
    // With no owner named, nobody is one.
    expect((await get(await signIn('keeper'))).status).toBe(403)
    vi.stubEnv('OWNER_USERNAME', 'Keeper')
    await post({ page: '/', visit: { from: 'direct', screen: 'large' } })
    const res = await get(await signIn('keeper'), 7)
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('private, no-store')
    const view = (await res.json()) as AnalyticsView
    expect(view.traffic.views).toEqual({ now: 1, before: 0 })
    expect(view.accounts.total).toBe(2)
    expect(view.accounts.joined.now).toBe(2)
    expect(view.accounts.waiting).toEqual({ resets: 0, sent: 0, posts: 0 })
    expect(view.parishes.states.find((s) => s.id === 'ohio')!.mass).toBeGreaterThan(100)
    // Totals only: no member's name or email.
    expect(JSON.stringify(view)).not.toMatch(/agnes|k@example/i)
  })
})

describe('analyticsView', () => {
  const last = new Date(2026, 11, 31)
  const none = Object.fromEntries(DIOCESES.map((d) => [d.slug, []])) as unknown as Record<
    DioceseSlug,
    TimesChurch[]
  >
  const view = (period: 7 | 30 | 91, on: Record<string, Counts>, more = {}) => {
    const days = daysOf(period, last)
    return analyticsView({
      period,
      days,
      counts: days.map((d) => on[d] ?? {}),
      accounts: { total: 3, joined: [], waiting: { resets: 0, sent: 0, posts: 0 } },
      churches: none,
      sentIn: 0,
      ...more,
    })
  }

  it('sets a period beside the one before it', () => {
    const v = view(7, {
      '2026-12-31': { 'page|quiz': 4, 'page|today': 6, 'visit|google|phone': 3 },
      '2026-12-25': { 'page|quiz': 7, 'visit|google|large': 1, 'visit|app|phone': 1 },
      '2026-12-24': { 'page|quiz': 5, 'visit|direct|large': 2 },
    })
    expect(v.traffic.views).toEqual({ now: 17, before: 5 })
    expect(v.traffic.visits).toEqual({ now: 5, before: 2 })
    expect(v.traffic.pages.map((r) => [r.label, r.n])).toEqual([
      ['Daily Quiz', 11],
      ['Today', 6],
    ])
    expect(v.traffic.sources.map((r) => [r.id, r.n])).toEqual([
      ['google', 4],
      ['app', 1],
    ])
    expect(v.traffic.screens.map((r) => [r.id, r.n])).toEqual([
      ['phone', 4],
      ['large', 1],
    ])
    expect(v.traffic.bars).toHaveLength(7)
    expect(v.traffic.bars[6]).toEqual({ from: '2026-12-31', to: '2026-12-31', n: 10 })
    expect(v.since).toBeNull()
  })

  it('says when counting began, if that is within the period', () => {
    expect(view(30, { '2026-12-20': { 'page|quiz': 1 } }).since).toBe('2026-12-20')
    expect(view(30, {}).since).toBeNull()
  })

  it('shows three months by week, and every day is in one', () => {
    const days = daysOf(91, last)
    const v = view(91, Object.fromEntries(days.map((d) => [d, { 'page|quiz': 1 }])), {
      accounts: {
        total: 2,
        joined: ['2026-12-31', '2026-12-25', '2026-09-01'],
        waiting: { resets: 0, sent: 0, posts: 0 },
      },
    })
    expect(v.traffic.bars.map((b) => b.n)).toEqual(Array(13).fill(7))
    expect(v.traffic.bars.at(-1)).toEqual({ from: '2026-12-25', to: '2026-12-31', n: 7 })
    expect(v.accounts.bars.at(-1)!.n).toBe(2)
    expect(v.accounts.joined).toEqual({ now: 2, before: 1 })
  })

  it('names churches and dioceses, and says what times we have', () => {
    const church = (id: string, more: Partial<TimesChurch>) =>
      ({ id, name: `St. ${id}`, town: 'Dayton', region: 'North', ...more }) as TimesChurch
    const mass = [{ day: 'Sunday', time: '10:00', vigil: false }] as TimesChurch['masses']
    const v = view(
      7,
      {
        '2026-12-31': {
          'church|Ann': 2,
          'church|other': 3,
          'search|near': 1,
          'area|cincinnati': 1,
          'area|elsewhere': 2,
        },
      },
      {
        churches: {
          ...none,
          cincinnati: [
            church('Ann', { masses: mass, checked: '2026-12-01' }),
            church('Bede', { masses: mass, confessions: [], checked: '2026-01-01' }),
            church('Clare', { noTimes: 'blocked' }),
            church('Denis', { noTimes: 'nosite' }),
          ],
        },
        sentIn: 1,
      },
    )
    expect(v.parishes.churches.map((r) => r.label)).toEqual([
      'Churches not in our times tables',
      'St. Ann, Dayton',
    ])
    expect(v.parishes.areas.map((r) => r.label)).toEqual([
      'Somewhere we have no times yet',
      'Archdiocese of Cincinnati',
    ])
    const counts = {
      churches: 4,
      mass: 2,
      confession: 0,
      blocked: 1,
      unclear: 0,
      nosite: 1,
      old: 1,
    }
    expect(v.parishes.states[0]).toEqual({ id: 'ohio', name: 'Ohio', ...counts })
    expect(v.parishes.dioceses[0]).toMatchObject(counts)
  })
})

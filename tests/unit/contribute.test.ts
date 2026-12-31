// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as account from '@/app/api/account/route'
import * as contributions from '@/app/api/account/contributions/route'
import * as owner from '@/app/api/owner/route'
import * as published from '@/app/api/parishes/times/route'
import { allChurches } from '@/lib/parishes/timesData'
import { findAccount } from '@/lib/accounts/accounts'
import { LIMITS } from '@/lib/accounts/limit'
import {
  contributionProblem,
  linesOf,
  pagePath,
  plainText,
  tidy,
  toTimes,
  webLink,
  type Contribution,
  type TimesBody,
} from '@/lib/contribute/rules'
import { addSent } from '@/lib/contribute/sent'
import { churchId } from '@/lib/contribute/times'
import { setNominatimSpacing } from '@/lib/parishes/nominatim'
import {
  applySentTimes,
  filterChurches,
  type SentTimes,
  type TimesChurch,
} from '@/lib/parishes/timesTable'
import { clearMemoryStore, listSize } from '@/lib/store'
import { toISODate, todayInZone } from '@/lib/utils/date'

const CHURCHES = await allChurches()
const LISTED = CHURCHES.find((c) => c.masses?.length && c.confessions?.length)!
const BLOCKED = CHURCHES.find((c) => c.noTimes === 'blocked')!
const HOSTS = ['hub.example']

const times = (more: Partial<TimesBody> = {}): TimesBody => ({
  kind: 'times',
  church: BLOCKED.id,
  source: 'https://www.stmary.example/mass',
  masses: [
    { day: 'Sunday', time: '09:30', detail: 'Spanish' },
    { day: 'Saturday', time: '17:00', detail: '' },
  ],
  confessions: [{ day: 'Saturday', start: '16:00', end: '16:45', detail: '' }],
  comment: '',
  ...more,
})
const NEW = {
  name: 'St. Example’s',
  town: 'Nowhere',
  region: 'South' as const,
  address: '1 Main St, Nowhere, OH 45000',
  website: 'www.example-parish.org',
}
const wrongField = (c: Contribution, now: Parameters<typeof contributionProblem>[1] = null) =>
  contributionProblem(tidy(c, HOSTS), now)?.field ?? null

describe('what may be sent in', () => {
  it('takes web addresses with or without https, and nothing else', () => {
    expect(webLink(' www.stmary.org/mass ')).toBe('https://www.stmary.org/mass')
    expect(webLink('http://stmary.org')).toBe('http://stmary.org/')
    for (const bad of [
      '',
      'st mary',
      'stmary',
      'javascript:alert(1)',
      'javascript://stmary.org/%0aalert(1)',
      'data:text/html,hi',
      'ftp://stmary.org',
      'https://user:pass@stmary.org',
      'https://stmary.org:8080',
      'https://127.0.0.1/',
      'http://localhost/',
      `https://stmary.org/${'a'.repeat(500)}`,
    ])
      expect(webLink(bad), bad).toBeNull()
  })

  it('takes only pages of this site', () => {
    expect(pagePath('/saints', HOSTS)).toBe('/saints')
    expect(pagePath('saints', HOSTS)).toBe('/saints')
    expect(pagePath('https://hub.example/bible/john/3?x=1#v16', HOSTS)).toBe('/bible/john/3#v16')
    // Would leave the site if it were used as a link.
    expect(pagePath('//evil.example', HOSTS)).toBe('/evil.example')
    expect(pagePath('https://hub.example//evil.example', HOSTS)).toBe('/evil.example')
    for (const bad of [
      '',
      '/\\evil.example',
      'the rosary page',
      'https://evil.example/saints',
      `/${'a'.repeat(400)}`,
    ])
      expect(pagePath(bad, HOSTS), bad).toBeNull()
  })

  it('takes out characters that hide or turn text around', () => {
    expect(plainText('a\u202eb\u0000c\r\n\n\n\nd ')).toBe('a b c\n\nd')
  })

  it('says which field is wrong', () => {
    expect(wrongField(times())).toBeNull()
    expect(wrongField(times({ masses: [], confessions: [] }))).toBe('masses')
    expect(wrongField(times({ masses: [{ day: 'Sunday', time: '', detail: '' }] }))).toBe('masses')
    const from = (start: string, end: string) =>
      times({ confessions: [{ day: 'Saturday', start, end, detail: '' }] })
    expect(wrongField(from('', '16:00'))).toBe('confessions')
    expect(wrongField(from('16:00', '04:45'))).toBe('confessions')
    expect(wrongField(from('16:00', ''))).toBeNull()
    expect(wrongField(times({ source: 'the bulletin' }))).toBe('source')
    for (const directory of [
      'https://masstimes.org/x',
      'www.masstimes.org',
      'discovermass.com/church/x',
      'https://thecatholicdirectory.com',
    ])
      expect(wrongField(times({ source: directory })), directory).toBe('source')
    // Sending back what is shown already helps nobody.
    expect(wrongField(times({ church: LISTED.id, ...linesOf(LISTED) }), linesOf(LISTED))).toBe(
      'masses',
    )
    const added = (more: Partial<typeof NEW>) =>
      wrongField(times({ church: null, details: { ...NEW, ...more } }))
    expect(added({})).toBeNull()
    expect(added({ name: ' ' })).toBe('name')
    expect(added({ town: '' })).toBe('town')
    expect(added({ address: '1 Main St' })).toBe('address')
    expect(added({ website: '' })).toBe('website')
    expect(added({ website: 'masstimes.org' })).toBe('website')
    expect(wrongField(times({ church: null }))).toBe('name')
    const correction = (page: string, wrong: string) =>
      wrongField({ kind: 'correction', page, wrong, right: '' })
    expect(correction('/saints', 'A date is wrong')).toBeNull()
    expect(correction('elsewhere page', 'A date is wrong')).toBe('page')
    expect(correction('/saints', '  ')).toBe('wrong')
  })

  it('sorts the times, drops repeats and marks the Sunday vigil', () => {
    const mass = { day: 'Saturday' as const, time: '17:00', detail: ' in  the chapel ' }
    const body = tidy(
      times({ masses: [mass, mass, { day: 'Saturday', time: '08:00', detail: '' }] }),
      HOSTS,
    ) as TimesBody
    expect(toTimes(body).masses).toEqual([
      { day: 'Saturday', time: '08:00', vigil: false },
      { day: 'Saturday', time: '17:00', vigil: true, note: 'in the chapel' },
    ])
  })
})

describe('applySentTimes', () => {
  const church = (more: Partial<TimesChurch> = {}): TimesChurch => ({
    id: 'st-ann',
    name: 'St. Ann',
    town: 'Troy',
    region: 'South',
    address: '1 Main St',
    lat: 39,
    lon: -84,
    website: 'https://ann.example/',
    source: 'https://ann.example/old',
    checked: '2026-12-01',
    masses: [{ day: 'Sunday', time: '09:00', vigil: false, language: 'Spanish' }],
    confessions: [{ day: 'Saturday', start: '16:00' }],
    confessionNote: 'Also by appointment.',
    note: 'From the winter schedule.',
    ...more,
  })
  const sent = (more: Partial<SentTimes> = {}): SentTimes => ({
    id: 'st-ann',
    masses: [{ day: 'Sunday', time: '10:00', vigil: false }],
    confessions: [{ day: 'Saturday', start: '16:00' }],
    source: 'https://ann.example/new',
    checked: '2026-12-20',
    ...more,
  })

  it('replaces a church’s times and the notes about them', () => {
    const [ann] = applySentTimes([church()], [sent()])
    expect(ann).toMatchObject({
      sentIn: true,
      checked: '2026-12-20',
      source: 'https://ann.example/new',
      confessionNote: 'Also by appointment.',
    })
    expect(ann.masses).toEqual(sent().masses)
    expect(ann.note).toBeUndefined()
    // The Masses are the same, though the language is now in the note; the confessions changed.
    const [same] = applySentTimes(
      [church()],
      [
        sent({
          masses: [{ day: 'Sunday', time: '09:00', vigil: false, note: 'Spanish' }],
          confessions: [],
        }),
      ],
    )
    expect(same.note).toBe('From the winter schedule.')
    expect(same.confessionNote).toBeUndefined()
  })

  it('gives way once we have read the page again', () => {
    const ours = church({ checked: '2027-01-02' })
    expect(applySentTimes([ours], [sent()])).toEqual([ours])
    expect(applySentTimes([ours], [])).toEqual([ours])
  })

  it('fills in a church that had none, and links to the page rather than a directory', () => {
    const none = church({
      masses: undefined,
      confessions: undefined,
      checked: undefined,
      noTimes: 'nosite',
      website: 'https://diocese.example/parishes',
    })
    const [ann] = applySentTimes([none], [sent()])
    expect(ann.noTimes).toBeUndefined()
    expect(ann.website).toBe('https://ann.example/new')
  })

  it('adds a church that isn’t listed, away from “Near me” when it isn’t on the map', () => {
    const { name, town, region, address, website } = church()
    const added = sent({
      id: 'st-new',
      church: { name, town, region, address, website, lat: 0, lon: 0 },
    })
    const all = applySentTimes([church()], [added, sent({ id: 'st-gone' })])
    expect(all.map((c) => c.id)).toEqual(['st-ann', 'st-new'])
    expect(filterChurches(all, { near: { lat: 39, lon: -84 }, miles: 25 })).toHaveLength(1)
  })
})

describe('the routes', () => {
  const PASSWORD = 'candle river window'
  let ip = 0
  const request = (method: string, cookie = '', body?: unknown, origin = 'https://hub.example') =>
    new Request('https://hub.example/api', {
      method,
      headers: { host: 'hub.example', origin, cookie, 'x-real-ip': `sent-${++ip}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  const signUp = async (username: string) => {
    const email = `${username}@example.com`
    const res = await account.POST(
      request('POST', '', { username, email, password: PASSWORD, over13: true }),
    )
    return res.headers.get('set-cookie')!.split(';')[0]
  }
  /** The owner's account is made first, then named in the setting. */
  const ownerCookie = async () => {
    const cookie = await signUp('Keeper')
    vi.stubEnv('OWNER_USERNAME', 'keeper')
    return cookie
  }
  const post = (cookie: string, body: unknown, origin?: string) =>
    contributions.POST(request('POST', cookie, body, origin))
  const mine = async (cookie: string) =>
    (await (await contributions.GET(request('GET', cookie))).json()).sent as {
      title: string
      status: string
    }[]
  const view = async (cookie: string) => (await owner.GET(request('GET', cookie))).json()
  const act = (cookie: string, body: unknown) => owner.POST(request('POST', cookie, body))
  const shown = async () =>
    applySentTimes(
      CHURCHES,
      ((await (await published.GET()).json()) as { churches: SentTimes[] }).churches,
    )

  beforeEach(() => {
    clearMemoryStore()
    setNominatimSpacing(0)
    for (const name of [
      'UPSTASH_REDIS_REST_URL',
      'UPSTASH_REDIS_REST_TOKEN',
      'KV_REST_API_URL',
      'KV_REST_API_TOKEN',
      'OWNER_USERNAME',
    ])
      vi.stubEnv(name, '')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('shows times only once the owner approves them, without the sender’s name', async () => {
    const [keeper, agnes] = [await ownerCookie(), await signUp('Agnes')]
    expect((await post(agnes, times())).status).toBe(201)
    expect(await mine(agnes)).toMatchObject([
      { title: `Times for ${BLOCKED.name}, ${BLOCKED.town}`, status: 'waiting' },
    ])
    expect((await shown()).some((c) => c.sentIn)).toBe(false)
    const me = await (await account.GET(request('GET', keeper))).json()
    expect(me.account.waiting).toBe(1)

    const { sent } = await view(keeper)
    expect(sent).toMatchObject([
      { by: 'Agnes', now: { masses: [], website: BLOCKED.website }, body: times() },
    ])
    expect(await (await act(keeper, { do: 'approve', id: sent[0].id })).json()).toEqual({
      ok: true,
      shown: 'shown',
    })
    const res = await published.GET()
    expect(res.headers.get('cache-control')).toContain('s-maxage=300')
    const { id } = (await findAccount('Agnes'))!
    const answer = await res.text()
    expect(answer).not.toContain('Agnes')
    expect(answer).not.toContain(id)
    expect((await shown()).find((c) => c.id === BLOCKED.id)).toMatchObject({
      sentIn: true,
      checked: toISODate(todayInZone()),
      masses: [
        { day: 'Sunday', time: '09:30', vigil: false, note: 'Spanish' },
        { day: 'Saturday', time: '17:00', vigil: true },
      ],
    })
    expect(await mine(agnes)).toMatchObject([{ status: 'approved' }])
    // Decided once only.
    expect((await act(keeper, { do: 'decline', id: sent[0].id })).status).toBe(404)

    const after = await view(keeper)
    expect(after.sent).toEqual([])
    expect(after.published).toMatchObject([{ id: BLOCKED.id, name: BLOCKED.name }])
    await act(keeper, { do: 'take-down', id: BLOCKED.id })
    expect((await shown()).some((c) => c.sentIn)).toBe(false)
  })

  it('declines, and marks a correction as done, without changing the site', async () => {
    const [keeper, agnes] = [await ownerCookie(), await signUp('Agnes')]
    await post(agnes, times())
    await post(agnes, {
      kind: 'correction',
      page: 'https://hub.example/saints',
      wrong: 'A date is wrong.',
      right: '',
    })
    const { sent } = await view(keeper)
    expect(sent.map((s: { title: string }) => s.title)).toContain('A correction to /saints')
    for (const s of sent)
      await act(keeper, { do: s.body.kind === 'times' ? 'decline' : 'approve', id: s.id })
    expect((await mine(agnes)).map((s) => s.status).sort()).toEqual(['approved', 'declined'])
    expect((await shown()).some((c) => c.sentIn)).toBe(false)
  })

  it('adds a new church with its place, and keeps it when its times are corrected', async () => {
    const [keeper, agnes] = [await ownerCookie(), await signUp('Agnes')]
    const asked: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      asked.push(new URL(url).searchParams.get('q')!)
      // The street isn't known, but the ZIP code is.
      return Response.json(
        asked.length > 1 ? [{ lat: '39.12341', lon: '-84.5', display_name: 'x' }] : [],
      )
    })
    const approve = async () => {
      const { sent } = await view(keeper)
      return (await act(keeper, { do: 'approve', id: sent[0].id })).json()
    }
    await post(agnes, times({ church: null, details: NEW }))
    expect(await approve()).toMatchObject({ shown: 'shown' })
    expect(asked).toEqual(['1 main st, nowhere, oh 45000', 'nowhere, oh 45000'])
    const id = churchId(NEW)
    expect(id).toBe('st-examples-nowhere')
    const found = async () => (await shown()).find((c) => c.id === id)
    expect(await found()).toMatchObject({
      name: 'St. Example’s',
      lat: 39.1234,
      website: 'https://www.example-parish.org/',
    })
    await post(agnes, times({ church: id, confessions: [] }))
    expect(await approve()).toMatchObject({ shown: 'shown' })
    expect(await found()).toMatchObject({ name: 'St. Example’s', confessions: [] })
    expect(asked).toHaveLength(2)
  })

  it('still adds a new church that isn’t on the map, and says so', async () => {
    const [keeper, agnes] = [await ownerCookie(), await signUp('Agnes')]
    vi.stubGlobal('fetch', async () => {
      throw new Error('down')
    })
    await post(
      agnes,
      times({ church: null, details: { ...NEW, address: '2 Side St, Lostville, OH 45001' } }),
    )
    const { sent } = await view(keeper)
    expect(sent[0].now).toBeNull()
    expect(await (await act(keeper, { do: 'approve', id: sent[0].id })).json()).toMatchObject({
      shown: 'shown, not on the map',
    })
  })

  it('refuses visitors, other sites, bad input and anyone but the owner', async () => {
    const [keeper, agnes] = [await ownerCookie(), await signUp('Agnes')]
    expect((await contributions.GET(request('GET'))).status).toBe(401)
    expect((await post('', times())).status).toBe(401)
    expect((await post(agnes, times(), 'https://evil.example')).status).toBe(403)
    for (const bad of [
      {},
      times({ church: 'no-such-church' }),
      times({ source: 'javascript:alert(1)' }),
      { ...times(), masses: [{ day: 'Someday', time: '09:00', detail: '' }] },
      { ...times(), masses: [{ day: 'Sunday', time: '25:00', detail: '' }] },
      { ...times({ church: null }), details: { ...NEW, region: 'Atlantis' } },
      { kind: 'correction', page: '/saints', wrong: 'x'.repeat(1001), right: '' },
      { kind: 'correction', page: 'https://evil.example/', wrong: 'x', right: '' },
    ])
      expect((await post(agnes, bad)).status, JSON.stringify(bad)).toBe(400)
    await post(agnes, times())
    const [{ id }] = (await view(keeper)).sent
    for (const body of [
      { do: 'approve', id },
      { do: 'decline', id },
      { do: 'take-down', id: BLOCKED.id },
    ])
      expect((await act(agnes, body)).status).toBe(403)
    expect(await mine(agnes)).toMatchObject([{ status: 'waiting' }])
  })

  it('limits how much one member sends', async () => {
    const agnes = await signUp('Agnes')
    const codes = []
    for (let i = 0; i <= LIMITS.sentPerHour; i++) codes.push((await post(agnes, times())).status)
    expect(codes.filter((c) => c === 201)).toHaveLength(LIMITS.sentPerHour)
    expect(codes.at(-1)).toBe(429)
  })

  it('removes what waits when the account is deleted or blocked, but not approved times', async () => {
    const keeper = await ownerCookie()
    const [agnes, lucy] = [await signUp('Agnes'), await signUp('Lucy')]
    await post(agnes, times())
    const [{ id }] = (await view(keeper)).sent
    await act(keeper, { do: 'approve', id })
    await post(agnes, times({ church: LISTED.id }))
    await post(lucy, times({ church: LISTED.id }))
    expect(await listSize('sent')).toBe(2)
    await account.DELETE(request('DELETE', agnes, { password: PASSWORD }))
    expect((await view(keeper)).sent).toMatchObject([{ by: 'Lucy' }])
    await act(keeper, { do: 'block', id: (await findAccount('Lucy'))!.id })
    expect((await view(keeper)).sent).toEqual([])
    expect(await listSize('sent')).toBe(0)
    expect((await shown()).filter((c) => c.sentIn)).toHaveLength(1)
  })

  it('shows the owner the fifty that have waited longest', async () => {
    const keeper = await ownerCookie()
    for (let i = 0; i < 52; i++) await addSent(`u${i % 4}`, `Number ${i}`, tidy(times(), HOSTS))
    const { sent, sentTotal } = await view(keeper)
    expect([sent.length, sentTotal]).toEqual([50, 52])
    expect(sent[0].by).toBe('Deleted member')
    // The limit for one member.
    for (let i = 0; i < 7; i++) expect(await addSent('u0', 'More', times())).toBeNull()
    expect(await addSent('u0', 'Too many', times())).toMatch(/as much as we can keep/)
  })

  it('leaves the table as it is when the database can’t be reached', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const res = await published.GET()
    expect(res.status).toBe(503)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(await res.json()).toEqual({ churches: [] })
  })
})

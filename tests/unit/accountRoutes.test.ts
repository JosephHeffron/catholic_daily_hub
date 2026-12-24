// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as account from '@/app/api/account/route'
import * as forgot from '@/app/api/account/forgot/route'
import * as password from '@/app/api/account/password/route'
import * as signin from '@/app/api/account/signin/route'
import * as signout from '@/app/api/account/signout/route'
import * as owner from '@/app/api/owner/route'
import { LIMITS } from '@/lib/accounts/limit'
import { clearMemoryStore } from '@/lib/store'

const PASSWORD = 'candle river window'
const HOST = 'hub.example'
let ip = 0

type Options = { cookie?: string; origin?: string | null; from?: string }
/** A request as our own page sends it, from a new address each time unless told otherwise. */
function request(method: string, body?: unknown, { cookie, origin, from }: Options = {}) {
  const headers: Record<string, string> = { host: HOST, 'x-real-ip': from ?? `test-${++ip}` }
  if (origin !== null) headers.origin = origin ?? `https://${HOST}`
  if (cookie) headers.cookie = cookie
  return new Request(`https://${HOST}/api`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}
const cookieOf = (res: Response) => (res.headers.get('set-cookie') ?? '').split(';')[0]
const signUp = (username: string, options?: Options) =>
  account.POST(
    request(
      'POST',
      { username, email: `${username}@example.com`, password: PASSWORD, over13: true },
      options,
    ),
  )
const signIn = (who: string, pass = PASSWORD, options?: Options) =>
  signin.POST(request('POST', { who, password: pass }, options))
const me = async (cookie: string) =>
  (await (await account.GET(request('GET', undefined, { cookie }))).json()).account

beforeEach(() => {
  clearMemoryStore()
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
})

describe('/api/account', () => {
  it('signs up, stays signed in by a cookie scripts can’t read, and signs out', async () => {
    const made = await signUp('Agnes')
    expect(made.status).toBe(201)
    expect(made.headers.get('cache-control')).toBe('private, no-store')
    expect(made.headers.get('set-cookie')).toMatch(
      /^session=[\w-]{43}; Path=\/; Max-Age=2592000; HttpOnly; SameSite=Lax$/,
    )
    const text = await made.text()
    expect(text).not.toMatch(/scrypt|hash|version/)
    const cookie = cookieOf(made)
    expect(await me(cookie)).toMatchObject({ username: 'Agnes', owner: false, mustChange: false })
    const out = await signout.POST(request('POST', {}, { cookie }))
    expect(out.headers.get('set-cookie')).toMatch(/^session=; .*Max-Age=0/)
    expect(await me(cookie)).toBeNull()
  })

  it('uses a __Host- cookie, over HTTPS only, in production', async () => {
    const { signInCookie, sessionToken } = await import('@/lib/accounts/http')
    vi.stubEnv('NODE_ENV', 'production')
    const cookie = signInCookie('t'.repeat(43))['Set-Cookie']
    expect(cookie).toMatch(/^__Host-session=t+; Path=\/; .*HttpOnly; SameSite=Lax; Secure$/)
    expect(sessionToken(request('GET', undefined, { cookie: cookie.split(';')[0] }))).toBe(
      't'.repeat(43),
    )
    // The development cookie counts for nothing there.
    expect(
      sessionToken(request('GET', undefined, { cookie: `session=${'t'.repeat(43)}` })),
    ).toBeNull()
  })

  it('answers null when nobody is signed in, whatever the cookie says', async () => {
    for (const cookie of ['', 'session=', 'session=short', `session=${'x'.repeat(43)}`, 'a=b; c'])
      expect(await me(cookie), cookie).toBeNull()
  })

  it('refuses a request that didn’t come from our own pages', async () => {
    const cookie = cookieOf(await signUp('Agnes'))
    for (const origin of ['https://evil.example', `https://${HOST}.evil.example`, 'null', null]) {
      const o = { cookie, origin }
      const body = { password: PASSWORD }
      expect((await account.DELETE(request('DELETE', body, o))).status).toBe(403)
      expect((await signUp('Lucy', { origin })).status).toBe(403)
      expect((await signIn('Agnes', PASSWORD, { origin })).status).toBe(403)
      expect((await signout.POST(request('POST', {}, o))).status).toBe(403)
      expect((await forgot.POST(request('POST', { who: 'Agnes' }, o))).status).toBe(403)
      const change = { current: PASSWORD, next: 'garden lantern stone' }
      expect((await password.POST(request('POST', change, o))).status).toBe(403)
    }
    expect(await me(cookie)).not.toBeNull()
  })

  it('refuses a sign-up with something missing, or without the age tick', async () => {
    const good = { username: 'Agnes', email: 'a@example.com', password: PASSWORD, over13: true }
    for (const bad of [{ over13: false }, { over13: undefined }, { username: '' }, { email: 5 }])
      expect((await account.POST(request('POST', { ...good, ...bad }))).status).toBe(400)
    const short = await account.POST(request('POST', { ...good, password: 'short' }))
    expect(await short.json()).toMatchObject({ field: 'password' })
  })

  it('gives the same answer for a wrong name and a wrong password', async () => {
    await signUp('Agnes')
    const wrong = await signIn('Agnes', 'not the password')
    const nobody = await signIn('Nobody', 'not the password')
    expect([wrong.status, nobody.status]).toEqual([401, 401])
    expect(await wrong.json()).toEqual(await nobody.json())
    expect(wrong.headers.get('set-cookie')).toBeNull()
  })

  it('gives the same answer to a forgotten password whether or not there is an account', async () => {
    await signUp('Agnes')
    const [real, none] = await Promise.all(
      ['Agnes', 'Nobody'].map((who) => forgot.POST(request('POST', { who }))),
    )
    expect(real.status).toBe(200)
    expect(await real.text()).toBe(await none.text())
  })

  it('deletes the account once the password is right', async () => {
    const cookie = cookieOf(await signUp('Agnes'))
    const bad = await account.DELETE(request('DELETE', { password: 'not it, sorry' }, { cookie }))
    expect(await bad.json()).toMatchObject({ field: 'current' })
    const done = await account.DELETE(request('DELETE', { password: PASSWORD }, { cookie }))
    expect(done.status).toBe(200)
    expect(await me(cookie)).toBeNull()
    expect((await signIn('Agnes')).status).toBe(401)
  })

  it('needs a sign-in to change a password or delete an account', async () => {
    const change = { current: PASSWORD, next: 'garden lantern stone' }
    expect((await password.POST(request('POST', change))).status).toBe(401)
    expect((await account.DELETE(request('DELETE', { password: PASSWORD }))).status).toBe(401)
  })

  it('says accounts are unavailable, rather than failing, when the database is', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const res = await signUp('Agnes')
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ error: expect.stringMatching(/unavailable/) })
  })
})

describe('the limits', () => {
  it('stop one address from trying password after password', async () => {
    await signUp('Agnes')
    const from = 'one-address'
    const tries = await Promise.all(
      Array.from({ length: LIMITS.checksPerHour }, (_, i) =>
        signIn(`nobody${i}`, 'not it, sorry', { from }),
      ),
    )
    expect(tries.every((r) => r.status === 401)).toBe(true)
    const over = await signIn('Agnes', PASSWORD, { from })
    expect(over.status).toBe(429)
    expect(over.headers.get('retry-after')).toBe('3600')
    expect((await signIn('Agnes', PASSWORD, { from: 'another-address' })).status).toBe(200)
  }, 30_000)

  it('stop many addresses from trying one account, whether or not it exists', async () => {
    await signUp('Barbara')
    for (const who of ['Barbara', 'NotAMember']) {
      const tries = Array.from({ length: LIMITS.checksPerAccountPerHour }, () =>
        signIn(who, 'not it, sorry'),
      )
      expect((await Promise.all(tries)).every((r) => r.status === 401)).toBe(true)
      expect((await signIn(who, 'not it, sorry')).status, who).toBe(429)
    }
    // Someone else's mistyped name isn't counted with it.
    expect((await signIn('AnotherName', 'not it, sorry')).status).toBe(401)
  }, 30_000)

  it('stop one address from making account after account', async () => {
    const from = 'sign-up-address'
    for (let i = 0; i < LIMITS.signUpsPerHour; i++)
      expect((await signUp(`Member${i}`, { from })).status).toBe(201)
    expect((await signUp('OneMore', { from })).status).toBe(429)
  })

  it('stop one address from asking for new passwords all day', async () => {
    const from = 'forgot-address'
    const ask = () => forgot.POST(request('POST', { who: 'Agnes' }, { from }))
    for (let i = 0; i < LIMITS.forgotPerHour; i++) expect((await ask()).status).toBe(200)
    expect((await ask()).status).toBe(429)
  })
})

describe('/api/owner', () => {
  const act = (cookie: string, body: object) =>
    owner.POST(request('POST', body, cookie ? { cookie } : {}))

  it('refuses visitors, members and a temporary sign-in', async () => {
    const member = cookieOf(await signUp('Agnes'))
    const boss = cookieOf(await signUp('Joseph'))
    const id = 'u000000000000000000'
    // Before the setting is made, nobody is the owner.
    expect((await owner.GET(request('GET', undefined, { cookie: boss }))).status).toBe(403)
    vi.stubEnv('OWNER_USERNAME', 'Joseph')
    for (const cookie of ['', member]) {
      expect((await owner.GET(request('GET', undefined, { cookie }))).status).toBe(403)
      for (const what of ['temporary-password', 'dismiss-reset', 'block', 'unblock'])
        expect((await act(cookie, { do: what, id })).status, what).toBe(403)
      expect((await act(cookie, { do: 'find', who: 'Agnes' })).status).toBe(403)
    }
    // Signed in with a temporary password, even the owner must first choose their own.
    await forgot.POST(request('POST', { who: 'Joseph' }))
    const { resets } = await (await owner.GET(request('GET', undefined, { cookie: boss }))).json()
    const made = await (
      await act(boss, { do: 'temporary-password', id: resets[0].id as string })
    ).json()
    const temp = cookieOf(await signIn('Joseph', made.password))
    expect((await owner.GET(request('GET', undefined, { cookie: temp }))).status).toBe(403)
  })

  it('takes a forgotten password from the request to a new one', async () => {
    await signUp('Agnes')
    const boss = cookieOf(await signUp('Joseph'))
    vi.stubEnv('OWNER_USERNAME', 'Joseph')
    await forgot.POST(request('POST', { who: 'agnes@example.com' }))
    expect(await me(boss)).toMatchObject({ owner: true, waiting: 1 })

    const page = await (await owner.GET(request('GET', undefined, { cookie: boss }))).json()
    expect(page.resets).toMatchObject([{ username: 'Agnes', email: 'agnes@example.com' }])
    expect(page.members.newest.map((m: { username: string }) => m.username)).toEqual([
      'Joseph',
      'Agnes',
    ])
    expect(page.members.newest.map((m: { owner: boolean }) => m.owner)).toEqual([true, false])
    expect(JSON.stringify(page)).not.toMatch(/scrypt|hash/)

    const { password: temporary } = await (
      await act(boss, { do: 'temporary-password', id: page.resets[0].id })
    ).json()
    const cookie = cookieOf(await signIn('Agnes', temporary))
    expect(await me(cookie)).toMatchObject({ mustChange: true })
    // Until then the temporary sign-in can do nothing else.
    const del = await account.DELETE(request('DELETE', { password: temporary }, { cookie }))
    expect(del.status).toBe(401)
    const changed = await password.POST(
      request('POST', { next: 'garden lantern stone' }, { cookie }),
    )
    expect(changed.status).toBe(200)
    expect(await me(cookieOf(changed))).toMatchObject({ mustChange: false })
    expect(await me(cookie)).toBeNull()
    expect(await me(boss)).toMatchObject({ waiting: 0 })
  })

  it('finds, blocks and unblocks members', async () => {
    await signUp('Agnes')
    const boss = cookieOf(await signUp('Joseph'))
    vi.stubEnv('OWNER_USERNAME', 'Joseph')
    const { member } = await (await act(boss, { do: 'find', who: 'agnes' })).json()
    expect(member).toMatchObject({ username: 'Agnes', blocked: false })
    expect((await act(boss, { do: 'block', id: member.id })).status).toBe(200)
    const blocked = await signIn('Agnes')
    expect(blocked.status).toBe(403)
    expect(blocked.headers.get('set-cookie')).toBeNull()
    // Someone guessing isn't told the account is blocked.
    expect((await signIn('Agnes', 'not it, sorry')).status).toBe(401)
    await act(boss, { do: 'unblock', id: member.id })
    expect((await signIn('Agnes')).status).toBe(200)
    expect((await act(boss, { do: 'block', id: 'u000000000000000000' })).status).toBe(404)
    expect((await act(boss, { do: 'delete-everything', id: member.id })).status).toBe(400)
  })
})

describe('the service worker', () => {
  it('never stores an account answer, so a shared computer keeps none', () => {
    const sw = readFileSync(join(process.cwd(), 'sw/sw.ts'), 'utf8')
    const rule = /\/\^(.+?)\/\.test\(url\.pathname\)/.exec(sw)
    expect(rule).not.toBeNull()
    const never = new RegExp(`^${rule![1].replaceAll('\\/', '/')}`)
    for (const path of ['/api/account', '/api/account/signin', '/api/owner'])
      expect(never.test(path), path).toBe(true)
    for (const path of ['/api/today', '/api/accounting', '/account'])
      expect(never.test(path), path).toBe(false)
    expect(sw.indexOf('new NetworkOnly()')).toBeLessThan(sw.indexOf('...defaultCache'))
  })
})

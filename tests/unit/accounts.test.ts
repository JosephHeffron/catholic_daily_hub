// @vitest-environment node
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import {
  askForReset,
  changePassword,
  checkSignIn,
  createAccount,
  deleteAccount,
  describe as describeAccount,
  endSession,
  findAccount,
  findMember,
  isOwner,
  makeTemporaryPassword,
  members,
  resetRequests,
  sessionAccount,
  setBlocked,
  startSession,
  dismissReset,
  type Account,
  type SignedIn,
} from '@/lib/accounts/accounts'
import { passwordEmail } from '@/lib/accounts/email'
import { hashPassword, temporaryPassword, verifyPassword } from '@/lib/accounts/password'
import { emailProblem, passwordProblem, usernameProblem } from '@/lib/accounts/rules'
import { clearMemoryStore, storeGet } from '@/lib/store'

// Passwords are scrambled for real; a test can hold the next one just before it is saved.
const gate = vi.hoisted(() => ({ hold: null as (() => Promise<void>) | null }))
vi.mock('@/lib/accounts/password', async (original) => {
  const real = await original<typeof import('@/lib/accounts/password')>()
  return {
    ...real,
    hashPassword: async (password: string) => {
      const hash = await real.hashPassword(password)
      await gate.hold?.()
      return hash
    },
  }
})

const PASSWORD = 'candle river window'
const make = async (username = 'Agnes', email = 'agnes@example.com', password = PASSWORD) => {
  const made = await createAccount({ username, email, password })
  if ('problem' in made) throw new Error(made.problem)
  return made
}
const fresh = async (a: Account) => (await findAccount(a.username))!

/** Starts a password change and holds it just before it is saved; call the result to finish it. */
async function changeUnderWay(me: SignedIn) {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  const reached = new Promise<void>((resolve) => {
    gate.hold = () => {
      gate.hold = null
      resolve()
      return held
    }
  })
  const changing = changePassword(me, PASSWORD, 'garden lantern stone')
  await reached
  return () => {
    release()
    return changing
  }
}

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
  gate.hold = null
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

describe('what a username, email and password may be', () => {
  it.each(['Agnes', 'st_agnes-3', 'abc', 'A2345678901234567890'])('accepts %s', (n) =>
    expect(usernameProblem(n)).toBeNull(),
  )
  it.each([
    'ab',
    'A23456789012345678901',
    '3agnes',
    '_agnes',
    'ag nes',
    'agnès',
    'a@b.co',
    'Admin',
    'owner',
    'CatholicDailyHub',
    'deleted-member',
    '',
  ])('refuses the username “%s”', (n) => expect(usernameProblem(n)).toBeTruthy())

  it.each(['a@example.com', ' A.b+c@Mail.Example.org '])('accepts the email %s', (e) =>
    expect(emailProblem(e)).toBeNull(),
  )
  it.each([
    '',
    'a',
    'a@b',
    'a b@example.com',
    'a@example.com,b@example.com',
    'a@example.com?bcc=x@example.com',
    '<a@example.com>',
    'agnès@example.com',
    'a\ud800@example.com',
    `${'a'.repeat(250)}@example.com`,
  ])('refuses the email “%s”', (e) => expect(emailProblem(e)).toBeTruthy())

  it('refuses short, long, common and guessable passwords', () => {
    expect(passwordProblem(PASSWORD)).toBeNull()
    for (const p of ['short', 'a'.repeat(129), 'password123', '1234567890', 'abababababab'])
      expect(passwordProblem(p), p).toBeTruthy()
    expect(passwordProblem('agnes-of-rome', ['Agnes-of-Rome'])).toMatch(/username or email/)
    expect(passwordProblem('agnesofrome', ['x', 'agnesofrome@example.com'])).toMatch(/username/)
  })
})

describe('passwords', () => {
  it('are kept only scrambled, each with its own salt', async () => {
    const [a, b] = await Promise.all([hashPassword(PASSWORD), hashPassword(PASSWORD)])
    expect(a).not.toBe(b)
    expect(a).not.toContain('candle')
    expect(await verifyPassword(PASSWORD, a)).toBe(true)
    expect(await verifyPassword('candle river windoW', a)).toBe(false)
    expect(await verifyPassword(PASSWORD, '')).toBe(false)
  })

  it('makes temporary ones that are long, random and easy to copy', () => {
    const made = new Set(Array.from({ length: 200 }, temporaryPassword))
    expect(made.size).toBe(200)
    for (const p of made) {
      expect(p).toMatch(/^[bcdfghjkmnpqrstvwxz2-9]{5}(-[bcdfghjkmnpqrstvwxz2-9]{5}){2}$/)
      expect(passwordProblem(p)).toBeNull()
    }
  })
})

describe('accounts', () => {
  it('are made once per username and per email, whatever the case', async () => {
    const made = await make()
    expect(made).toMatchObject({ username: 'Agnes', email: 'agnes@example.com', version: 1 })
    expect(JSON.stringify(made)).not.toContain(PASSWORD)
    expect(
      await createAccount({ username: 'AGNES', email: 'other@example.com', password: PASSWORD }),
    ).toMatchObject({ field: 'username' })
    expect(
      await createAccount({ username: 'Lucy', email: ' Agnes@Example.com', password: PASSWORD }),
    ).toMatchObject({ field: 'email' })
    // The refused sign-up didn't keep the name it asked for.
    expect(await findAccount('Lucy')).toBeNull()
    await make('Lucy', 'lucy@example.com')
    expect((await members()).total).toBe(2)
  })

  it('are found by username or email, never by part of one', async () => {
    const made = await make()
    expect((await findAccount(' agnes '))?.id).toBe(made.id)
    expect((await findAccount('AGNES@example.com'))?.id).toBe(made.id)
    for (const who of ['', 'agne', 'agnes@example', 'user:agnes'])
      expect(await findAccount(who), who).toBeNull()
  })

  it('sign in with the right password only', async () => {
    const a = await make()
    expect(await checkSignIn(a, PASSWORD)).toMatchObject({ temp: false })
    expect(await checkSignIn(a, 'candle river')).toBeNull()
    expect(await checkSignIn(null, PASSWORD)).toBeNull()
  })

  it('stay signed in by a token of which only a hash is kept, until they sign out', async () => {
    const a = await make()
    const token = await startSession(a)
    expect(await storeGet(`session:${token}`)).toBeNull()
    expect((await sessionAccount(token))?.account.id).toBe(a.id)
    expect(await sessionAccount(`${token}x`)).toBeNull()
    await endSession(token)
    expect(await sessionAccount(token)).toBeNull()
  })

  it('sign out everywhere when the password changes', async () => {
    const a = await make()
    const token = await startSession(a)
    const me = (await sessionAccount(token))!
    expect(await changePassword(me, 'wrong password', 'garden lantern stone')).toMatchObject({
      field: 'current',
    })
    expect(await changePassword(me, PASSWORD, 'short')).toMatchObject({ field: 'password' })
    expect(await changePassword(me, PASSWORD, 'garden lantern stone')).toMatchObject({ version: 2 })
    expect(await sessionAccount(token)).toBeNull()
    expect(await checkSignIn(await fresh(a), PASSWORD)).toBeNull()
    expect(await checkSignIn(await fresh(a), 'garden lantern stone')).not.toBeNull()
  })

  it('are deleted whole, and the name and email are free again', async () => {
    const a = await make()
    await askForReset('Agnes')
    const token = await startSession(a)
    expect(await deleteAccount(a, 'wrong password')).toMatchObject({ field: 'current' })
    expect(await deleteAccount(a, PASSWORD)).toBeNull()
    expect(await sessionAccount(token)).toBeNull()
    expect(await findAccount('Agnes')).toBeNull()
    expect(await members()).toEqual({ total: 0, newest: [] })
    expect(await resetRequests()).toEqual([])
    await make()
  })

  it('stay deleted when a password change was already under way', async () => {
    const a = await make()
    const token = await startSession(a)
    const me = (await sessionAccount(token))!
    const finish = await changeUnderWay(me)
    expect(await deleteAccount(a, PASSWORD)).toBeNull()
    expect(await finish()).toMatchObject({ problem: expect.stringMatching(/no longer exists/) })
    expect(await sessionAccount(token)).toBeNull()
    expect(await members()).toEqual({ total: 0, newest: [] })
  })
})

describe('a forgotten password', () => {
  it('only flags the account; the old password works until a new one is chosen', async () => {
    const a = await make()
    const token = await startSession(a)
    await askForReset('nobody')
    await askForReset('nobody@example.com')
    expect(await resetRequests()).toEqual([])
    await askForReset('agnes@example.com')
    await askForReset('Agnes')
    expect(await resetRequests()).toMatchObject([{ id: a.id, email: 'agnes@example.com' }])
    expect(await sessionAccount(token)).not.toBeNull()

    const made = (await makeTemporaryPassword(a.id))!
    expect(JSON.stringify(await fresh(a))).not.toContain(made.password)
    expect(await resetRequests()).toMatchObject([{ tempUntil: made.until }])

    // The temporary one signs in, but only to choose a new password.
    const checked = (await checkSignIn(await fresh(a), made.password))!
    expect(checked.temp).toBe(true)
    const me = (await sessionAccount(await startSession(checked.account, true)))!
    expect(await describeAccount(me)).toMatchObject({ mustChange: true })
    await changePassword(me, '', 'garden lantern stone')
    expect(await resetRequests()).toEqual([])
    expect(await checkSignIn(await fresh(a), made.password)).toBeNull()
    expect(await checkSignIn(await fresh(a), PASSWORD)).toBeNull()
    expect(await checkSignIn(await fresh(a), 'garden lantern stone')).toMatchObject({ temp: false })
  })

  it('is over when the old password is used after all', async () => {
    const a = await make()
    await askForReset('Agnes')
    const made = (await makeTemporaryPassword(a.id))!
    const token = await startSession(await fresh(a), true)
    expect(await sessionAccount(token)).toMatchObject({ mustChange: true })
    expect(await checkSignIn(await fresh(a), PASSWORD)).toMatchObject({ temp: false })
    expect(await sessionAccount(token)).toBeNull()
    expect(await resetRequests()).toEqual([])
    expect(await checkSignIn(await fresh(a), made.password)).toBeNull()
  })

  it('gives a temporary password that stops working after three days, and ends its sign-in', async () => {
    const a = await make()
    const made = (await makeTemporaryPassword(a.id))!
    const token = await startSession(await fresh(a), true)
    vi.useFakeTimers({ now: Date.now() + 3 * 24 * 3600 * 1000 + 1000, toFake: ['Date'] })
    expect(await checkSignIn(await fresh(a), made.password)).toBeNull()
    expect(await sessionAccount(token)).toBeNull()
  })

  it('is replaced by a second temporary password, which ends the first one’s sign-in', async () => {
    const a = await make()
    const first = (await makeTemporaryPassword(a.id))!
    const token = await startSession(await fresh(a), true)
    await new Promise((done) => setTimeout(done, 5))
    const second = (await makeTemporaryPassword(a.id))!
    expect(await sessionAccount(token)).toBeNull()
    expect(await checkSignIn(await fresh(a), first.password)).toBeNull()
    expect(await checkSignIn(await fresh(a), second.password)).toMatchObject({ temp: true })
  })

  it('can be dismissed, which changes nothing else', async () => {
    const a = await make()
    await askForReset('Agnes')
    await dismissReset(a.id)
    expect(await resetRequests()).toEqual([])
    expect(await checkSignIn(await fresh(a), PASSWORD)).not.toBeNull()
  })

  it('opens an email with the address, the password and the way in, all escaped', () => {
    const email = passwordEmail(
      { username: 'Agnes', email: 'agnes+a&b@example.com' },
      { password: 'k7xmq-4tzbn-w9hds', until: '2027-01-03T17:00:00.000Z' },
      'https://hub.example',
    )
    const url = new URL(email.href)
    expect(decodeURIComponent(url.pathname)).toBe('agnes+a&b@example.com')
    expect([...url.searchParams.keys()]).toEqual(['subject', 'body'])
    expect(url.searchParams.get('body')).toBe(email.text)
    expect(email.text).toContain('k7xmq-4tzbn-w9hds')
    expect(email.text).toContain('https://hub.example/account')
    expect(email.text).toContain('Sunday, January 3')
  })
})

describe('the owner', () => {
  it('is the account named in OWNER_USERNAME, and nobody without it', async () => {
    const a = await make()
    expect(isOwner(a)).toBe(false)
    vi.stubEnv('OWNER_USERNAME', ' AGNES ')
    expect(isOwner(a)).toBe(true)
    expect(isOwner(await make('Lucy', 'lucy@example.com'))).toBe(false)
  })

  it('keeps that name from being taken by someone else', async () => {
    vi.stubEnv('OWNER_USERNAME', 'Joseph')
    expect(
      await createAccount({ username: 'joseph', email: 'x@example.com', password: PASSWORD }),
    ).toMatchObject({ field: 'username' })
    // Deleting the owner's account would free it.
    vi.stubEnv('OWNER_USERNAME', '')
    const a = await make('Joseph', 'joseph@example.com')
    vi.stubEnv('OWNER_USERNAME', 'Joseph')
    expect(await deleteAccount(a, PASSWORD)).toMatchObject({
      problem: expect.stringMatching(/owner/),
    })
    expect(await findAccount('Joseph')).not.toBeNull()
  })

  it('sees how many requests wait, which members don’t', async () => {
    const owner = await make('Joseph', 'joseph@example.com')
    const a = await make()
    await askForReset('Agnes')
    vi.stubEnv('OWNER_USERNAME', 'Joseph')
    expect(await describeAccount({ account: owner, mustChange: false })).toMatchObject({
      owner: true,
      waiting: 1,
    })
    const me = await describeAccount({ account: a, mustChange: false })
    expect(me).toMatchObject({ owner: false })
    expect(me).not.toHaveProperty('waiting')
    expect(JSON.stringify(me)).not.toContain('scrypt')
  })

  it('can block a member, which ends their sign-ins, and unblock them', async () => {
    const a = await make()
    const token = await startSession(a)
    await askForReset('Agnes')
    expect(await setBlocked(a.id, true)).toMatchObject({ blocked: true })
    expect(await sessionAccount(token)).toBeNull()
    expect(await resetRequests()).toEqual([])
    await askForReset('Agnes')
    expect(await resetRequests()).toEqual([])
    expect(await makeTemporaryPassword(a.id)).toBeNull()
    expect(await findMember('agnes')).toMatchObject({ blocked: true })
    expect(await setBlocked(a.id, false)).toMatchObject({ blocked: false })
    // The old sign-in doesn't come back.
    expect(await sessionAccount(token)).toBeNull()
    expect(await setBlocked('u000000000000000000', true)).toBeNull()
  })

  it('stays blocked when a password change was already under way', async () => {
    const a = await make()
    const me = (await sessionAccount(await startSession(a)))!
    const finish = await changeUnderWay(me)
    await setBlocked(a.id, true)
    expect(await finish()).toMatchObject({ blocked: true })
    expect(await findMember('Agnes')).toMatchObject({ blocked: true })
  })

  it('can’t block their own account', async () => {
    const owner = await make('Joseph', 'joseph@example.com')
    vi.stubEnv('OWNER_USERNAME', 'Joseph')
    expect(await setBlocked(owner.id, true)).toBeNull()
  })
})

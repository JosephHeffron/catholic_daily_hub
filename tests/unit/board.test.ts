// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as account from '@/app/api/account/route'
import * as board from '@/app/api/account/board/route'
import * as owner from '@/app/api/owner/route'
import * as questions from '@/app/api/questions/route'
import { findAccount } from '@/lib/accounts/accounts'
import { LIMITS } from '@/lib/accounts/limit'
import { REPLIES_MAX, WAITING_EACH, WAITING_MAX, write } from '@/lib/board/posts'
import {
  beginning,
  draftProblem,
  MAX,
  tidyDraft,
  type BoardPage,
  type MyEntry,
  type OwnerBoard,
  type PublicEntry,
  type ThreadView,
} from '@/lib/board/rules'
import { PAGE } from '@/lib/board/view'
import { clearMemoryStore, listSize, storeGet } from '@/lib/store'

describe('what may be written', () => {
  it('needs a question, a title and a text for a post, and words in a reply', () => {
    const wrong = (kind: 'question' | 'post' | 'reply', title: string, text: string) =>
      draftProblem(tidyDraft({ kind, title, text }))?.field ?? null
    expect(wrong('question', 'Why ashes?', '')).toBeNull()
    expect(wrong('question', ' \u200b ', 'x')).toBe('title')
    expect(wrong('post', 'Lent', ' ')).toBe('text')
    expect(wrong('post', '', 'x')).toBe('title')
    expect(wrong('post', 'Lent', 'x')).toBeNull()
    expect(wrong('reply', '', ' \n ')).toBe('text')
    expect(wrong('reply', '', 'Yes')).toBeNull()
  })

  it('keeps line breaks in the text only, and gives a reply no title', () => {
    expect(tidyDraft({ kind: 'question', title: 'a\n b\u202e', text: 'c\r\n\n\n\nd' })).toEqual({
      kind: 'question',
      title: 'a b',
      text: 'c\n\nd',
    })
    expect(tidyDraft({ kind: 'reply', title: 'x', text: 'y' }).title).toBe('')
  })

  it('cuts the beginning of a text between words', () => {
    expect(beginning('short\ntext')).toBe('short text')
    expect(beginning('one two three four', 10)).toBe('one two…')
    expect(beginning('x'.repeat(30), 10)).toBe(`${'x'.repeat(10)}…`)
  })
})

describe('the routes', () => {
  const PASSWORD = 'candle river window'
  let ip = 0
  const request = (method: string, cookie = '', body?: unknown, origin = 'https://hub.example') =>
    new Request('https://hub.example/api', {
      method,
      headers: { host: 'hub.example', origin, cookie, 'x-real-ip': `board-${++ip}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  const signUp = async (username: string) => {
    const email = `${username}@example.com`
    const res = await account.POST(
      request('POST', '', { username, email, password: PASSWORD, over13: true }),
    )
    return res.headers.get('set-cookie')!.split(';')[0]
  }
  const ownerCookie = async () => {
    const cookie = await signUp('Keeper')
    vi.stubEnv('OWNER_USERNAME', 'keeper')
    return cookie
  }
  // The board keeps things in order by the millisecond, so no two may be sent in the same one.
  const nextMoment = () => new Promise((resolve) => setTimeout(resolve, 2))
  const post = async (cookie: string, body: unknown, origin?: string) => {
    await nextMoment()
    return board.POST(request('POST', cookie, body, origin))
  }
  const act = async (cookie: string, body: unknown) => {
    await nextMoment()
    return owner.POST(request('POST', cookie, body))
  }
  const ask = async (cookie: string, title = 'Why ashes?', text = 'On Ash Wednesday.') => {
    const res = await post(cookie, { do: 'write', kind: 'question', title, text })
    return (await res.json()) as { entry: PublicEntry; shown: boolean }
  }
  const answer = async (cookie: string, to: string, text = 'A sign of penance.') => {
    const res = await post(cookie, { do: 'reply', to, text })
    return (await res.json()) as { entry: PublicEntry; shown: boolean }
  }
  const read = (query = '') =>
    questions.GET(new Request(`https://hub.example/api/questions${query}`))
  const list = async (query = '') => ((await (await read(query)).json()) as BoardPage).threads
  const open = async (id: string) => (await (await read(`?id=${id}`)).json()) as ThreadView
  const mine = async (cookie: string) =>
    ((await (await board.GET(request('GET', cookie))).json()) as { mine: MyEntry[] }).mine
  const view = async (cookie: string) =>
    ((await (await owner.GET(request('GET', cookie))).json()) as { board: OwnerBoard }).board
  /** A member whose first question the owner has approved. */
  const trusted = async (keeper: string, name: string) => {
    const cookie = await signUp(name)
    const { entry } = await ask(cookie, `First by ${name}`)
    await act(keeper, { do: 'show-post', id: entry.id })
    return { cookie, first: entry.id }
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
    vi.unstubAllEnvs()
    vi.useRealTimers()
  })

  it('holds back what a new member writes until the owner approves one', async () => {
    const [keeper, agnes] = [await ownerCookie(), await signUp('Agnes')]
    const first = await ask(agnes)
    const second = await ask(agnes, 'And why palms?')
    expect([first.shown, second.shown]).toEqual([false, false])
    expect(await list()).toEqual([])
    expect((await read(`?id=${first.entry.id}`)).status).toBe(404)
    expect((await mine(agnes)).map((e) => e.status)).toEqual(['waiting', 'waiting'])
    const { waiting } = await view(keeper)
    expect(waiting.map((e) => [e.title, e.by, e.text])).toEqual([
      ['Why ashes?', 'Agnes', 'On Ash Wednesday.'],
      ['And why palms?', 'Agnes', 'On Ash Wednesday.'],
    ])
    const me = async (cookie: string) =>
      (await (await account.GET(request('GET', cookie))).json()).account
    expect(await me(keeper)).toMatchObject({ waiting: 2, mayPost: true })
    expect((await me(agnes)).mayPost).toBe(false)

    expect((await act(keeper, { do: 'show-post', id: first.entry.id })).status).toBe(200)
    expect(await list()).toMatchObject([
      { title: 'Why ashes?', by: 'Agnes', replies: 0, text: 'On Ash Wednesday.' },
    ])
    expect((await me(agnes)).mayPost).toBe(true)
    // What already waited still waits; what comes next doesn't.
    expect((await view(keeper)).waiting).toHaveLength(1)
    const third = await ask(agnes, 'Why incense?')
    expect(third.shown).toBe(true)
    expect((await list()).map((t) => t.title)).toContain('Why incense?')

    await act(keeper, { do: 'hide-post', id: second.entry.id })
    expect((await mine(agnes)).find((e) => e.id === second.entry.id)?.status).toBe('hidden')
    expect((await act(keeper, { do: 'show-post', id: second.entry.id })).status).toBe(404)
  })

  it('shows replies in order, counts them, and gives away no account id', async () => {
    const keeper = await ownerCookie()
    const agnes = await trusted(keeper, 'Agnes')
    const { entry } = await answer(keeper, agnes.first)
    expect(entry).toMatchObject({ kind: 'reply', by: 'Keeper', title: '' })
    await answer(agnes.cookie, agnes.first, 'Thank you!')
    const found = await open(agnes.first)
    expect(found.replies.map((r) => [r.by, r.text])).toEqual([
      ['Keeper', 'A sign of penance.'],
      ['Agnes', 'Thank you!'],
    ])
    expect(await list()).toMatchObject([{ replies: 2 }])
    const text = (await (await read(`?id=${agnes.first}`)).text()) + JSON.stringify(await list())
    expect(text).not.toMatch(/u[0-9a-f]{18}/)
    expect(text).not.toContain('@example.com')
    expect((await read()).headers.get('cache-control')).toBe('public, max-age=0, s-maxage=60')
    // A reply can't be opened, or answered, as if it were a question.
    expect((await read(`?id=${entry.id}`)).status).toBe(404)
    expect((await post(keeper, { do: 'reply', to: entry.id, text: 'x' })).status).toBe(404)
  })

  it('lets members delete only their own, with the replies to it', async () => {
    const keeper = await ownerCookie()
    const agnes = await trusted(keeper, 'Agnes')
    const lucy = await trusted(keeper, 'Lucy')
    const mineToo = await answer(lucy.cookie, agnes.first)
    const other = await answer(agnes.cookie, lucy.first)
    expect((await post(lucy.cookie, { do: 'delete', id: agnes.first })).status).toBe(404)
    expect((await post(keeper, { do: 'delete', id: agnes.first })).status).toBe(404)
    await post(agnes.cookie, { do: 'delete', id: other.entry.id })
    expect((await open(lucy.first)).replies).toEqual([])
    expect((await list()).find((t) => t.id === lucy.first)?.replies).toBe(0)
    await post(agnes.cookie, { do: 'delete', id: agnes.first })
    expect((await list()).map((t) => t.id)).toEqual([lucy.first])
    expect(await storeGet(`post:${mineToo.entry.id}`)).toBeNull()
    expect((await mine(lucy.cookie)).map((e) => e.id)).toEqual([lucy.first])
    expect(await mine(agnes.cookie)).toEqual([])
  })

  it('brings reports to the owner, who hides it or keeps it', async () => {
    const keeper = await ownerCookie()
    const agnes = await trusted(keeper, 'Agnes')
    const [lucy, clare] = [await signUp('Lucy'), await signUp('Clare')]
    const spam = await answer(agnes.cookie, agnes.first, 'Buy this!')
    const tell = (cookie: string, id: string) => post(cookie, { do: 'report', id })
    expect((await tell(agnes.cookie, spam.entry.id)).status).toBe(400)
    expect((await tell(lucy, 'p000000000000000000')).status).toBe(404)
    await tell(lucy, spam.entry.id)
    await tell(lucy, spam.entry.id)
    await tell(clare, spam.entry.id)
    const { reported } = await view(keeper)
    expect(reported).toMatchObject([
      { text: 'Buy this!', reports: 2, to: { id: agnes.first, title: 'First by Agnes' } },
    ])
    expect(JSON.stringify(reported)).not.toMatch(/Lucy|Clare/)

    await act(keeper, { do: 'keep-post', id: spam.entry.id })
    expect((await view(keeper)).reported).toEqual([])
    // The same member can't bring it back, but another can.
    await tell(lucy, spam.entry.id)
    expect((await view(keeper)).reported).toEqual([])
    await tell(keeper, spam.entry.id)
    expect((await view(keeper)).reported).toHaveLength(1)
    await act(keeper, { do: 'hide-post', id: spam.entry.id })
    expect((await view(keeper)).reported).toEqual([])
    expect((await open(agnes.first)).replies).toEqual([])
    expect((await tell(clare, spam.entry.id)).status).toBe(404)
    // Hidden with its question, a reported reply has nothing left to decide.
    const reply = await answer(agnes.cookie, agnes.first)
    await tell(lucy, reply.entry.id)
    await act(keeper, { do: 'hide-post', id: agnes.first })
    expect((await read(`?id=${agnes.first}`)).status).toBe(404)
    expect((await view(keeper)).reported).toEqual([])
    expect(await listSize('board-reported')).toBe(0)
  })

  it('drops a reply that waited while its question was taken down', async () => {
    const keeper = await ownerCookie()
    const agnes = await trusted(keeper, 'Agnes')
    const lucy = await signUp('Lucy')
    await answer(lucy, agnes.first)
    expect((await view(keeper)).waiting).toHaveLength(1)
    await post(agnes.cookie, { do: 'delete', id: agnes.first })
    expect((await view(keeper)).waiting).toEqual([])
    expect(await listSize('board-waiting')).toBe(0)
    expect((await mine(lucy)).map((e) => e.status)).toEqual(['hidden'])
  })

  it('keeps what others can see when an account is deleted, without the name', async () => {
    const keeper = await ownerCookie()
    const agnes = await trusted(keeper, 'Agnes')
    const lucy = await signUp('Lucy')
    await ask(lucy, 'Still waiting')
    const { id } = (await findAccount('Agnes'))!
    for (const cookie of [agnes.cookie, lucy])
      await account.DELETE(request('DELETE', cookie, { password: PASSWORD }))
    expect(await list()).toMatchObject([{ title: 'First by Agnes', by: 'Deleted member' }])
    expect((await open(agnes.first)).thread.by).toBe('Deleted member')
    expect((await view(keeper)).waiting).toEqual([])
    expect(await listSize('board-waiting')).toBe(0)
    expect(await listSize(`posts-by:${id}`)).toBe(0)
    // The name is free again, but what the old account wrote isn't the new one's.
    const next = await signUp('Agnes')
    expect((await open(agnes.first)).thread.by).toBe('Deleted member')
    expect((await post(next, { do: 'delete', id: agnes.first })).status).toBe(404)
    // The owner can still take it down.
    await act(keeper, { do: 'hide-post', id: agnes.first })
    expect(await list()).toEqual([])
  })

  it('shows nothing by a blocked member, until they are unblocked', async () => {
    const keeper = await ownerCookie()
    const agnes = await trusted(keeper, 'Agnes')
    const lucy = await trusted(keeper, 'Lucy')
    await answer(agnes.cookie, lucy.first)
    const { id } = (await findAccount('Agnes'))!
    await act(keeper, { do: 'block', id })
    expect((await list()).map((t) => t.by)).toEqual(['Lucy'])
    expect((await read(`?id=${agnes.first}`)).status).toBe(404)
    expect((await open(lucy.first)).replies).toEqual([])
    expect((await post(lucy.cookie, { do: 'reply', to: agnes.first, text: 'x' })).status).toBe(404)
    expect((await ask(agnes.cookie)) as object).toHaveProperty('error')
    await act(keeper, { do: 'unblock', id })
    expect(await list()).toHaveLength(2)
  })

  it('refuses visitors, other sites, bad input and anyone but the owner', async () => {
    const [keeper, agnes] = [await ownerCookie(), await signUp('Agnes')]
    const good = { do: 'write', kind: 'question', title: 'Why ashes?', text: '' }
    expect((await board.GET(request('GET'))).status).toBe(401)
    expect((await post('', good)).status).toBe(401)
    expect((await post(agnes, good, 'https://evil.example')).status).toBe(403)
    for (const bad of [
      {},
      { ...good, title: '  ' },
      { ...good, kind: 'reply' },
      { ...good, title: 'x'.repeat(MAX.title + 1) },
      { ...good, text: 'x'.repeat(MAX.text + 1) },
      { do: 'reply', to: 'board', text: 'x' },
      { do: 'delete', id: 'users' },
    ])
      expect((await post(agnes, bad)).status, JSON.stringify(bad)).toBe(400)
    const { entry } = await ask(agnes)
    for (const what of ['show-post', 'hide-post', 'keep-post'])
      expect((await act(agnes, { do: what, id: entry.id })).status).toBe(403)
    expect((await act(keeper, { do: 'keep-post', id: entry.id })).status).toBe(404)
    // Nobody can report, or answer, what only the owner should see.
    expect((await post(keeper, { do: 'report', id: entry.id })).status).toBe(404)
    expect((await post(keeper, { do: 'reply', to: entry.id, text: 'x' })).status).toBe(404)
  })

  it('refuses odd addresses before the database is asked', async () => {
    vi.stubEnv('NODE_ENV', 'production') // Without Redis, asking it would answer 503.
    for (const query of ['?x=1', '?page=0', '?page=26', '?page=1&x=2', '?id=users', '?id='])
      expect((await read(query)).status, query).toBe(400)
    const res = await read()
    expect(res.status).toBe(503)
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  it('turns the pages, newest first', async () => {
    const free = { free: true }
    for (let i = 0; i <= PAGE; i++) {
      vi.useFakeTimers({ now: 1_800_000_000_000 + i * 1000, toFake: ['Date'] })
      await write('u1', { kind: 'post', title: `Post ${i}`, text: 'x' }, free)
    }
    const first = (await (await read()).json()) as BoardPage
    expect([first.threads.length, first.more, first.threads[0].title]).toEqual([
      PAGE,
      true,
      `Post ${PAGE}`,
    ])
    const second = (await (await read('?page=2')).json()) as BoardPage
    expect([second.threads.map((t) => t.title), second.more]).toEqual([['Post 0'], false])
  })

  it('limits how much can be written', async () => {
    const keeper = await ownerCookie()
    const agnes = await signUp('Agnes')
    const codes = []
    for (let i = 0; i <= WAITING_EACH; i++)
      codes.push(
        (await post(agnes, { do: 'write', kind: 'question', title: 'x', text: '' })).status,
      )
    expect(codes).toEqual([...Array(WAITING_EACH).fill(201), 429])
    let last = 0
    for (let i = 0; i <= LIMITS.postsPerHour; i++)
      last = (await post(keeper, { do: 'write', kind: 'question', title: 'x', text: '' })).status
    expect(last).toBe(429)

    const draft = { kind: 'reply', title: '', text: 'x' } as const
    const thread = await write('u1', { ...draft, kind: 'question', title: 'x' }, { free: true })
    if ('problem' in thread) throw new Error(thread.problem)
    for (let i = 0; i < REPLIES_MAX; i++) await write('u1', draft, { to: thread.id, free: true })
    expect(await write('u1', draft, { to: thread.id, free: true })).toHaveProperty('problem')
    for (let i = WAITING_EACH; i < WAITING_MAX; i++) await write(`w${i}`, draft, { free: false })
    expect(await write('w', draft, { free: false })).toHaveProperty('problem')
  })
})

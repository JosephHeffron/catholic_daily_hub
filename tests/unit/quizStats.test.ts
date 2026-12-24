// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as account from '@/app/api/account/route'
import * as route from '@/app/api/account/stats/route'
import { findAccount, statsKey } from '@/lib/accounts/accounts'
import { bookOf, QUESTIONS, type Question } from '@/lib/quiz/bank'
import { DAILY_DAYS, ENOUGH, RECENT, type CategoryId } from '@/lib/quiz/meta'
import {
  addAnswers,
  addDaily,
  NO_STATS,
  statsView,
  type MarkedAnswer,
  type QuizStats,
} from '@/lib/quiz/stats'
import { clearMemoryStore, storeGet } from '@/lib/store'
import { addDays, toISODate, todayInZone } from '@/lib/utils/date'

const TODAY = '2026-12-24'
const answers = (category: CategoryId, marks: string, level = 1): MarkedAnswer[] =>
  [...marks].map((m) => ({ category, level, book: null, correct: m === '1' }))
const after = (...lists: MarkedAnswer[][]) => lists.reduce(addAnswers, NO_STATS)
const ids = (rows: { id: string }[]) => rows.map((r) => r.id)

describe('the stats', () => {
  it('name strengths and what to practice once there are enough answers', () => {
    const view = statsView(
      after(
        answers('bible', '1111111111'),
        answers('latin', '1110000000'),
        answers('saints', '1111111100'),
        answers('prayers', '1110111011'),
        answers('history', '111111111'), // nine: too few to say
        answers('teaching', '1111100000'),
      ),
      TODAY,
    )
    expect(view.strong.map((r) => [r.id, r.percent])).toEqual([
      ['bible', 100],
      ['prayers', 80], // a tie keeps the site's own order
      ['saints', 80],
    ])
    expect(view.practice.map((r) => [r.id, r.percent])).toEqual([
      ['latin', 30],
      ['teaching', 50],
    ])
    // Strongest first, then those with too few answers.
    expect(ids(view.subjects).slice(0, 6)).toEqual([
      'bible',
      'prayers',
      'saints',
      'teaching',
      'latin',
      'history',
    ])
    expect(view.subjects).toHaveLength(8)
    expect(view.subjects[5]).toMatchObject({ ready: false, answered: ENOUGH - 1 })
    expect(view.answered).toBe(59)
  })

  it('never puts a subject in both lists, and names three at most', () => {
    const all: CategoryId[] = ['bible', 'prayers', 'history', 'saints', 'miracles', 'latin']
    const good = statsView(after(...all.map((c) => answers(c, '1111111111'))), TODAY)
    expect([good.strong.length, good.practice.length]).toEqual([3, 0])
    const poor = statsView(after(...all.map((c) => answers(c, '0000000001'))), TODAY)
    expect([poor.strong.length, poor.practice.length]).toEqual([0, 3])
  })

  it('go by the newest answers, so practice shows', () => {
    const stats = after(answers('latin', '0'.repeat(60)), answers('latin', '1'.repeat(30)))
    expect(stats.subjects.latin.marks).toHaveLength(RECENT)
    const latin = statsView(stats, TODAY).subjects[0]
    expect(latin).toMatchObject({ id: 'latin', percent: 75, answered: 90 })
  })

  it('count by difficulty and by book too, in the Bible’s order', () => {
    const about = (book: string, level: number): MarkedAnswer => ({
      category: 'bible',
      level,
      book,
      correct: true,
    })
    const view = statsView(
      after([about('matthew', 5), about('genesis', 1), about('genesis', 1)]),
      TODAY,
    )
    expect(view.books.map((b) => [b.label, b.answered])).toEqual([
      ['Genesis', 2],
      ['Matthew', 1],
    ])
    expect(view.levels.map((l) => l.answered)).toEqual([2, 0, 0, 0, 1])
  })

  it('count a day’s quiz once and keep 30 days', () => {
    const five = answers('bible', '11010')
    const first = addDaily(NO_STATS, TODAY, five, TODAY)!
    expect(first.daily).toEqual({ [TODAY]: 3 })
    expect(first.subjects.bible.total).toBe(5)
    expect(addDaily(first, TODAY, five, TODAY)).toBeNull()

    const old: QuizStats = { ...NO_STATS, daily: { '2026-11-24': 5, '2026-11-25': 4 } }
    const next = addDaily(old, TODAY, five, TODAY)!
    expect(next.daily).toEqual({ '2026-11-25': 4, [TODAY]: 3 })
    const { daily } = statsView(next, TODAY)
    expect(daily).toHaveLength(DAILY_DAYS)
    expect([daily[0], daily[1], daily.at(-1)]).toEqual([
      { date: '2026-11-25', score: 4 },
      { date: '2026-11-26', score: null },
      { date: TODAY, score: 3 },
    ])
  })

  it('are empty, not wrong, before the first quiz', () => {
    const view = statsView(NO_STATS, TODAY)
    expect(view).toMatchObject({ answered: 0, strong: [], practice: [], books: [] })
    expect(view.subjects.every((s) => !s.ready && s.percent === 0)).toBe(true)
  })
})

describe('/api/account/stats', () => {
  const PASSWORD = 'candle river window'
  let ip = 0
  const request = (method: string, cookie = '', body?: unknown, origin = 'https://hub.example') =>
    new Request('https://hub.example/api', {
      method,
      headers: { host: 'hub.example', origin, cookie, 'x-real-ip': `stats-${++ip}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  const signUp = async (username: string) => {
    const res = await account.POST(
      request('POST', '', {
        username,
        email: `${username}@example.com`,
        password: PASSWORD,
        over13: true,
      }),
    )
    return res.headers.get('set-cookie')!.split(';')[0]
  }
  const stats = async (cookie: string) => (await route.GET(request('GET', cookie))).json()
  const right = (q: Question) => ({ id: q.id, choice: q.answer })
  const wrong = (q: Question) => ({ id: q.id, choice: (q.answer + 1) % 4 })
  const today = () => toISODate(todayInZone())
  const latin = QUESTIONS.filter((q) => q.category === 'latin').slice(0, 10)
  const five = QUESTIONS.slice(0, 5)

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

  it('counts a finished quiz, marked by the server and seen by that member only', async () => {
    const [agnes, lucy] = [await signUp('Agnes'), await signUp('Lucy')]
    const sent = [...latin.slice(0, 7).map(right), ...latin.slice(7).map(wrong)]
    // What the browser claims about the marks isn't read.
    const body = { answers: sent.map((a) => ({ ...a, correct: true })) }
    const res = await route.POST(request('POST', agnes, body))
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('private, no-store')
    expect(await stats(agnes)).toMatchObject({
      answered: 10,
      practice: [{ id: 'latin', percent: 70 }],
    })
    expect(await stats(lucy)).toMatchObject({ answered: 0 })
  })

  it('counts the Daily Quiz once a day, and yesterday’s if finished late', async () => {
    const cookie = await signUp('Agnes')
    const send = (date: string) =>
      route.POST(request('POST', cookie, { date, answers: five.map(right) }))
    expect((await send(today())).status).toBe(200)
    expect((await send(today())).status).toBe(200)
    expect(await stats(cookie)).toMatchObject({ answered: 5 })
    expect((await send(toISODate(addDays(todayInZone(), -1)))).status).toBe(200)
    expect(await stats(cookie)).toMatchObject({ answered: 10 })
    for (const days of [-2, 1])
      expect((await send(toISODate(addDays(todayInZone(), days)))).status).toBe(400)
    const { daily } = await stats(cookie)
    expect(daily.slice(-3).map((d: { score: number | null }) => d.score)).toEqual([null, 5, 5])
  })

  it('counts a book’s questions under the book', async () => {
    const cookie = await signUp('Agnes')
    const ruth = QUESTIONS.filter((q) => bookOf(q) === 'ruth').slice(0, 5)
    await route.POST(request('POST', cookie, { answers: ruth.map(right) }))
    expect((await stats(cookie)).books).toMatchObject([{ id: 'ruth', label: 'Ruth', answered: 5 }])
  })

  it('refuses visitors, other sites and anything that isn’t a quiz', async () => {
    const good = { answers: five.map(right) }
    expect((await route.GET(request('GET'))).status).toBe(401)
    expect((await route.POST(request('POST', '', good))).status).toBe(401)
    const cookie = await signUp('Agnes')
    expect((await route.POST(request('POST', cookie, good, 'https://evil.example'))).status).toBe(
      403,
    )
    for (const bad of [
      {},
      { answers: [] },
      { answers: [right(five[0]), right(five[0])] },
      { answers: [{ id: 'latin-no-such-question', choice: 0 }] },
      { answers: [{ id: five[0].id, choice: 4 }] },
      { answers: QUESTIONS.slice(0, 21).map(right) },
      { date: today(), answers: five.slice(0, 4).map(right) },
      { date: 'today', answers: five.map(right) },
    ])
      expect((await route.POST(request('POST', cookie, bad))).status, JSON.stringify(bad)).toBe(400)
    expect(await stats(cookie)).toMatchObject({ answered: 0 })
  })

  it('goes when the account is deleted', async () => {
    const cookie = await signUp('Agnes')
    await route.POST(request('POST', cookie, { answers: five.map(right) }))
    const { id } = (await findAccount('Agnes'))!
    expect(await storeGet(statsKey(id))).not.toBeNull()
    await account.DELETE(request('DELETE', cookie, { password: PASSWORD }))
    expect(await storeGet(statsKey(id))).toBeNull()
  })
})

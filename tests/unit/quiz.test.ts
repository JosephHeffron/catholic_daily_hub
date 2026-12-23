import { afterEach, describe, expect, it, vi } from 'vitest'
import { POST as check } from '@/app/api/quiz/check/route'
import { bookBySlug } from '@/lib/bible/books'
import { ATTEMPT_KEY, attemptFor, parseAttempt, score, type Answered } from '@/lib/quiz/attempt'
import {
  QUESTIONS,
  QuestionSchema,
  byBook,
  byFilter,
  mark,
  publicQuestion,
  questionById,
  quizBooks,
} from '@/lib/quiz/bank'
import { cellOrder, dailyCategory, dailyQuiz } from '@/lib/quiz/daily'
import { CATEGORIES, CATEGORY_IDS } from '@/lib/quiz/meta'
import { longDate, parseScore, percent, performance, scorePath } from '@/lib/quiz/share'
import { todaysQuestions } from '@/lib/quiz/today'
import { cacheSet } from '@/lib/utils/cache'
import { addDays, parseYMD } from '@/lib/utils/date'
import { latinBySlug } from '@/lib/utils/latin'
import { ROSARY_SETS } from '@/lib/utils/rosary'
import { searchKey } from '@/lib/utils/searchKey'

describe('question bank', () => {
  it('has at least 600 valid questions with unique ids', () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(600)
    for (const q of QUESTIONS) expect(() => QuestionSchema.parse(q), q.id).not.toThrow()
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length)
    for (const q of QUESTIONS) expect(q.id.startsWith(`${q.category}-`), q.id).toBe(true)
  })

  it('has four different options per question and no repeated question', () => {
    const seen = new Set<string>()
    for (const q of QUESTIONS) {
      expect(new Set(q.options.map(searchKey)).size, q.id).toBe(4)
      const key = searchKey(q.question).replace(/[^a-z0-9]/g, '')
      expect(seen.has(key), q.id).toBe(false)
      seen.add(key)
    }
  })

  it('fills every category at every level, enough for the daily rotation', () => {
    expect(CATEGORIES.map((c) => c.id)).toEqual([...CATEGORY_IDS])
    for (const c of CATEGORY_IDS) {
      for (let level = 1; level <= 5; level++)
        expect(cellOrder(c, level).length, `${c} ${level}`).toBeGreaterThanOrEqual(16)
    }
  })

  // Phase 6: the books whose unit (20 or more questions of their own) has been done.
  const BOOK_QUIZZES_DONE: string[] = [
    'genesis',
    'exodus',
    'leviticus',
    'numbers',
    'deuteronomy',
    'joshua',
    'judges',
    'zephaniah',
    'haggai',
    'zechariah',
    'malachi',
    '1-maccabees',
    '2-maccabees',
    'matthew',
    'mark',
    'luke',
    'john',
    'acts',
    'romans',
    '1-corinthians',
    '2-corinthians',
    'galatians',
    'ephesians',
    'philippians',
    'colossians',
    '1-thessalonians',
    '2-thessalonians',
    '1-timothy',
    '2-timothy',
    'titus',
    'philemon',
    'hebrews',
    'james',
    '1-peter',
    '2-peter',
    '1-john',
    '2-john',
    '3-john',
    'jude',
    'revelation',
    'ruth',
    '1-samuel',
    '2-samuel',
    '1-kings',
    '2-kings',
    '1-chronicles',
    '2-chronicles',
    'ezra',
    'nehemiah',
    'tobit',
    'judith',
    'esther',
    'job',
    'psalms',
    'proverbs',
    'ecclesiastes',
    'song-of-songs',
    'wisdom',
    'sirach',
    'isaiah',
    'jeremiah',
    'lamentations',
    'baruch',
    'ezekiel',
    'daniel',
    'hosea',
    'joel',
    'amos',
    'obadiah',
    'jonah',
    'micah',
    'nahum',
    'habakkuk',
  ]
  it.each(BOOK_QUIZZES_DONE)('has a full quiz on %s', (slug) => {
    expect(quizBooks().some((b) => b.slug === slug)).toBe(true)
    for (let level = 1; level <= 5; level++) {
      expect(
        byBook(slug, 'mixed').filter((q) => q.level === level).length,
        `level ${level}`,
      ).toBeGreaterThanOrEqual(3)
    }
    expect(
      QUESTIONS.filter((q) => q.id.startsWith(`bible-${slug}-`)).length,
    ).toBeGreaterThanOrEqual(20)
  })

  it('asks about both Testaments at every Bible level', () => {
    for (let level = 1; level <= 5; level++) {
      const count = { old: 0, new: 0 }
      for (const q of QUESTIONS.filter((x) => x.category === 'bible' && x.level === level)) {
        const slug = /^\/bible\/([a-z0-9-]+)\//.exec(q.link ?? '')?.[1]
        const book = slug ? bookBySlug(slug) : undefined
        if (book) count[book.testament]++
      }
      expect(count.old, `level ${level}`).toBeGreaterThanOrEqual(3)
      expect(count.new, `level ${level}`).toBeGreaterThanOrEqual(3)
    }
  })

  it('spreads the correct answer across the four positions', () => {
    for (let pos = 0; pos < 4; pos++) {
      const share = QUESTIONS.filter((q) => q.answer === pos).length / QUESTIONS.length
      expect(share).toBeGreaterThan(0.15)
      expect(share).toBeLessThan(0.35)
    }
  })

  it('links only to pages that exist', () => {
    const fixed = new Set(['/bible', '/confession', '/rosary', '/saints', '/calendar', '/latin'])
    for (const q of QUESTIONS) {
      if (!q.link) continue
      const bible = /^\/bible\/([a-z0-9-]+)\/(\d+)$/.exec(q.link)
      const latin = /^\/latin\/([a-z0-9-]+)$/.exec(q.link)
      const rosary = /^\/rosary\/([a-z]+)$/.exec(q.link)
      if (bible) {
        const book = bookBySlug(bible[1])
        expect(book, q.id).toBeTruthy()
        expect(Number(bible[2]), q.id).toBeLessThanOrEqual(book!.chapters)
      } else if (latin) expect(latinBySlug(latin[1]), q.id).toBeTruthy()
      else if (rosary)
        expect(
          ROSARY_SETS.map((s) => s.toLowerCase()),
          q.id,
        ).toContain(rosary[1])
      else expect(fixed.has(q.link), `${q.id}: ${q.link}`).toBe(true)
    }
  })

  it('never uses the modern copyrighted (ICEL) English', () => {
    const all = JSON.stringify(QUESTIONS)
    for (const phrase of [
      'And with your spirit',
      'you take away the sins of the world',
      'consubstantial with the Father',
      'We lift them up to the Lord',
      'that you should enter under my roof',
      'Go forth, the Mass is ended',
    ]) {
      expect(all).not.toContain(phrase)
    }
  })

  it('keeps answers out of the public question', () => {
    const q = QUESTIONS[0]
    const pub = publicQuestion(q)
    expect(Object.keys(pub).sort()).toEqual(['category', 'id', 'level', 'options', 'question'])
    expect(JSON.stringify(pub)).not.toContain(q.explanation)
  })

  it('marks a choice', () => {
    const q = questionById('bible-noah-ark')!
    expect(mark(q, q.answer)).toMatchObject({
      correct: true,
      answer: q.answer,
      source: 'Genesis 6–8',
      link: '/bible/genesis/6',
    })
    expect(mark(q, (q.answer + 1) % 4).correct).toBe(false)
    expect(questionById('nope')).toBeNull()
  })

  it('filters by category and difficulty', () => {
    const easySaints = byFilter(['saints'], 'easy')
    expect(easySaints.length).toBe(32)
    expect(easySaints.every((q) => q.category === 'saints' && q.level <= 2)).toBe(true)
    expect(byFilter(['latin', 'bible'], 'hard').every((q) => q.level >= 4)).toBe(true)
    expect(byFilter([...CATEGORY_IDS], 'mixed')).toHaveLength(QUESTIONS.length)
  })
})

describe('dailyQuiz', () => {
  const start = parseYMD(2027, 1, 1)

  it('is the same for the same date, and five levels from five categories', () => {
    const a = dailyQuiz(parseYMD(2026, 12, 18))
    expect(a).toEqual(dailyQuiz(parseYMD(2026, 12, 18)))
    expect(a.date).toBe('2026-12-18')
    const qs = a.ids.map((id) => questionById(id)!)
    expect(qs.map((q) => q.level)).toEqual([1, 2, 3, 4, 5])
    expect(new Set(qs.map((q) => q.category)).size).toBe(5)
    expect(dailyQuiz(parseYMD(2026, 12, 19)).ids).not.toEqual(a.ids)
  })

  it('asks every question in one full cycle, never repeating one within 128 days', () => {
    // A cell is visited every 8 days, so the cycle is 8 × the largest cell (at least two years);
    // the Bible cells outgrow two years as Phase 6 adds books.
    const largest = Math.max(
      ...CATEGORY_IDS.flatMap((c) => [1, 2, 3, 4, 5].map((l) => cellOrder(c, l).length)),
    )
    const days = Math.max(730, CATEGORY_IDS.length * largest)
    const lastSeen = new Map<string, number>()
    for (let i = 0; i < days; i++) {
      const { ids } = dailyQuiz(addDays(start, i))
      const qs = ids.map((id) => questionById(id)!)
      expect(qs.map((q) => q.level)).toEqual([1, 2, 3, 4, 5])
      expect(new Set(qs.map((q) => q.category)).size).toBe(5)
      for (const id of ids) {
        const prev = lastSeen.get(id)
        if (prev !== undefined) expect(i - prev, id).toBeGreaterThanOrEqual(128)
        lastSeen.set(id, i)
      }
    }
    // Over the cycle every question is asked.
    expect(lastSeen.size).toBe(QUESTIONS.length)
  })

  it('rotates the categories so each is asked about as often', () => {
    const counts = new Map<string, number>()
    for (let k = 0; k < 80; k++)
      for (let l = 1; l <= 5; l++)
        counts.set(dailyCategory(k, l), (counts.get(dailyCategory(k, l)) ?? 0) + 1)
    expect([...counts.values()]).toEqual(Array(8).fill(50))
  })
})

describe('todaysQuestions', () => {
  const tz = process.env.TZ
  afterEach(() => {
    vi.useRealTimers()
    process.env.TZ = tz
    if (tz === undefined) delete process.env.TZ
  })
  const at = async (iso: string) => {
    vi.setSystemTime(new Date(iso))
    const { date, questions } = await todaysQuestions()
    return { date, ids: questions.map((q) => q.id) }
  }

  it('changes at midnight Eastern, whatever time zone the server runs in', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const day = { date: '2027-03-01', ids: dailyQuiz(parseYMD(2027, 3, 1)).ids }
    const next = { date: '2027-03-02', ids: dailyQuiz(parseYMD(2027, 3, 2)).ids }
    for (const zone of ['UTC', 'Asia/Tokyo', 'America/Los_Angeles']) {
      process.env.TZ = zone
      expect(await at('2027-03-01T05:00:01Z'), zone).toEqual(day)
      expect(await at('2027-03-02T04:59:59Z'), zone).toEqual(day)
      expect(await at('2027-03-02T05:00:01Z'), zone).toEqual(next)
    }
  })

  it('keeps the day’s saved questions when the bank changes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-04-10T16:00:00Z'))
    // What an older bank chose that day.
    const saved = dailyQuiz(parseYMD(2027, 4, 11)).ids
    await cacheSet('quiz:daily:2027-04-10', saved, 3600)
    expect(await at('2027-04-10T16:00:00Z')).toEqual({ date: '2027-04-10', ids: saved })
    // A saved question that has since been removed can't be asked.
    await cacheSet('quiz:daily:2027-04-10', [...saved.slice(1), 'bible-removed'], 3600)
    expect((await at('2027-04-10T16:00:00Z')).ids).toEqual(dailyQuiz(parseYMD(2027, 4, 10)).ids)
  })
})

describe('sharing', () => {
  it('formats the date, percentage and performance line', () => {
    expect(longDate('2026-12-18')).toBe('Friday, December 18, 2026')
    expect(percent(4, 5)).toBe(80)
    expect(percent(0, 0)).toBe(0)
    expect(performance(5)).toMatch(/^Perfect/)
    expect(performance(0)).toMatch(/beginner/)
    expect(new Set([0, 1, 2, 3, 4, 5].map((n) => performance(n))).size).toBe(6)
    expect(performance(20, 20)).toBe(performance(5))
  })

  it('links a shared result to its score page, which reads it back', () => {
    const answers = [true, true, false, true, true].map((correct) => ({ correct }))
    expect(scorePath('2026-12-19', answers)).toBe('/quiz/score/2026-12-19/11011')
    expect(parseScore('2026-12-19', '11011')).toEqual({
      date: '2026-12-19',
      marks: [true, true, false, true, true],
    })
    expect(parseScore('2028-02-29', '00000')?.marks).toEqual([false, false, false, false, false])
    for (const [date, marks] of [
      ['2026-02-30', '11111'],
      ['2027-02-29', '11111'],
      ['2026-1-19', '11111'],
      ['2026-12-19', '1111'],
      ['2026-12-19', '111111'],
      ['2026-12-19', '11a11'],
      ['2026-12-19', 'abc'],
    ]) {
      expect(parseScore(date, marks), `${date}/${marks}`).toBeNull()
    }
  })
})

describe('the stored attempt', () => {
  const ids = ['a-1', 'a-2', 'a-3', 'a-4', 'a-5']
  const ans = (id: string, choice: number, answer: number): Answered => ({
    id,
    choice,
    answer,
    correct: choice === answer,
    question: 'Q?',
    options: ['w', 'x', 'y', 'z'],
    explanation: 'Because.',
    source: 'CCC 1',
  })

  it('is read back only when well formed', () => {
    expect(ATTEMPT_KEY).toBe('dailyQuiz')
    const good = { date: '2026-12-18', ids, answers: [ans('a-1', 0, 0), ans('a-2', 1, 2)] }
    expect(parseAttempt(good)).toEqual(good)
    expect(parseAttempt(null)).toBeNull()
    expect(parseAttempt({ ...good, date: 'today' })).toBeNull()
    expect(parseAttempt({ ...good, answers: [ans('a-2', 0, 0)] })).toBeNull()
    // A tampered "correct" flag is recomputed from the choice and the answer.
    expect(
      parseAttempt({ ...good, answers: [{ ...ans('a-1', 1, 0), correct: true }] })!.answers[0]
        .correct,
    ).toBe(false)
    expect(score(good.answers)).toBe(1)
  })

  it('belongs to today only, and keeps a finished result if the quiz changed', () => {
    const half = { date: '2026-12-18', ids, answers: [ans('a-1', 0, 0)] }
    expect(attemptFor(half, '2026-12-18', ids)).toBe(half)
    expect(attemptFor(half, '2026-12-19', ids)).toBeNull()
    expect(attemptFor(half, '2026-12-18', ['b-1', ...ids.slice(1)])).toBeNull()
    const done = { ...half, answers: ids.map((id) => ans(id, 0, 0)) }
    expect(attemptFor(done, '2026-12-18', ['b-1', ...ids.slice(1)])).toBe(done)
  })
})

describe('POST /api/quiz/check', () => {
  const post = (body: unknown) =>
    check(
      new Request('http://localhost/api/quiz/check', {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json' },
      }),
    )

  it('marks right and wrong answers', async () => {
    const q = questionById('teaching-seven-sacraments')!
    const right = await post({ id: q.id, choice: q.answer })
    expect(right.status).toBe(200)
    expect(right.headers.get('cache-control')).toBe('no-store')
    expect(await right.json()).toMatchObject({
      correct: true,
      answer: q.answer,
      explanation: q.explanation,
    })
    const wrong = await (await post({ id: q.id, choice: (q.answer + 2) % 4 })).json()
    expect(wrong.correct).toBe(false)
  })

  it('rejects bad input', async () => {
    expect((await post({ id: 'nope', choice: 1 })).status).toBe(404)
    expect((await post({ id: 'bible-noah-ark', choice: 4 })).status).toBe(400)
    expect((await post({ choice: 1 })).status).toBe(400)
    const notJson = await check(
      new Request('http://localhost/api/quiz/check', { method: 'POST', body: 'x' }),
    )
    expect(notJson.status).toBe(400)
  })
})

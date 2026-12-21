import { describe, expect, it } from 'vitest'
import { POST } from '@/app/api/learn/route'
import { BOOKS } from '@/lib/bible/books'
import { BOOK_QUIZ_MIN, QUESTIONS, bookOf, byBook, questionById, quizBooks } from '@/lib/quiz/bank'
import { LearnSettingsSchema, pickLearn } from '@/lib/quiz/learn'
import {
  CATEGORY_IDS,
  DEFAULT_SETTINGS,
  DIFFICULTIES,
  DIFFICULTY_LEVELS,
  parseSettings,
} from '@/lib/quiz/meta'

describe('pickLearn', () => {
  it('keeps to the chosen categories and the difficulty’s levels', () => {
    for (const difficulty of DIFFICULTIES) {
      const qs = pickLearn({ categories: ['bible', 'saints'], length: 20, difficulty })
      expect(qs.length).toBe(
        Math.min(
          20,
          QUESTIONS.filter(
            (q) =>
              ['bible', 'saints'].includes(q.category) &&
              DIFFICULTY_LEVELS[difficulty].includes(q.level),
          ).length,
        ),
      )
      for (const q of qs) {
        expect(['bible', 'saints']).toContain(q.category)
        expect(DIFFICULTY_LEVELS[difficulty]).toContain(q.level)
      }
    }
  })

  it('returns the asked length with no repeats', () => {
    for (const length of [5, 10, 15, 20] as const) {
      const qs = pickLearn({ categories: [...CATEGORY_IDS], length, difficulty: 'mixed' })
      expect(qs).toHaveLength(length)
      expect(new Set(qs.map((q) => q.id)).size).toBe(length)
    }
  })

  it('returns the whole pool when it is smaller than the length', () => {
    const qs = pickLearn({ categories: ['latin'], length: 20, difficulty: 'medium' })
    expect(qs).toHaveLength(16)
  })

  it('is random', () => {
    const settings = { categories: [...CATEGORY_IDS], length: 10, difficulty: 'mixed' } as const
    const a = pickLearn({ ...settings, categories: [...settings.categories] })
      .map((q) => q.id)
      .join()
    const b = pickLearn({ ...settings, categories: [...settings.categories] })
      .map((q) => q.id)
      .join()
    expect(a).not.toBe(b)
  })

  it('sends no answers', () => {
    for (const q of pickLearn({ categories: [...CATEGORY_IDS], length: 20, difficulty: 'mixed' })) {
      expect(Object.keys(q).sort()).toEqual(['category', 'id', 'level', 'options', 'question'])
      expect(q.options).toEqual(questionById(q.id)?.options)
    }
  })
})

describe('LearnSettingsSchema', () => {
  const ok = { categories: ['bible'], length: 5, difficulty: 'easy' }
  it('accepts valid settings and removes duplicate categories', () => {
    expect(
      LearnSettingsSchema.parse({ ...ok, categories: ['bible', 'bible', 'latin'] }).categories,
    ).toEqual(['bible', 'latin'])
  })
  it.each([
    { ...ok, categories: [] },
    { ...ok, categories: ['astrology'] },
    { ...ok, length: 7 },
    { ...ok, length: '5' },
    { ...ok, difficulty: 'extreme' },
  ])('rejects %j', (bad) => {
    expect(LearnSettingsSchema.safeParse(bad).success).toBe(false)
  })
})

describe('parseSettings', () => {
  it('keeps valid stored settings', () => {
    expect(
      parseSettings({ categories: ['latin', 'bible'], length: 15, difficulty: 'hard' }),
    ).toEqual({
      categories: ['bible', 'latin'],
      length: 15,
      difficulty: 'hard',
    })
  })
  it('falls back to the defaults for bad values', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings({ categories: ['x'], length: 3, difficulty: 'y' })).toEqual(
      DEFAULT_SETTINGS,
    )
  })
})

describe('POST /api/learn', () => {
  const call = (body: string) =>
    POST(
      new Request('http://localhost/api/learn', {
        method: 'POST',
        body,
        headers: { 'content-type': 'application/json' },
      }),
    )

  it('returns the questions, uncached', async () => {
    const res = await call(
      JSON.stringify({ categories: ['prayers', 'history'], length: 5, difficulty: 'easy' }),
    )
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    const { questions } = await res.json()
    expect(questions).toHaveLength(5)
    expect(JSON.stringify(questions)).not.toMatch(/"(answer|explanation|source)"/)
  })

  it('answers 400 to bad input', async () => {
    expect((await call('not json')).status).toBe(400)
    expect(
      (await call(JSON.stringify({ categories: [], length: 5, difficulty: 'easy' }))).status,
    ).toBe(400)
  })
})

describe('quizzes on one book of the Bible', () => {
  it('reads the book from the question’s chapter link', () => {
    expect(bookOf(questionById('bible-noah-ark')!)).toBe('genesis')
    expect(bookOf({ ...questionById('bible-noah-ark')!, link: '/latin/credo' })).toBeNull()
    expect(bookOf({ ...questionById('bible-noah-ark')!, link: '/bible/not-a-book/1' })).toBeNull()
  })

  it('offers only books with enough questions, in Bible order', () => {
    const books = quizBooks()
    expect(books.map((b) => b.slug)).toContain('genesis')
    for (const b of books) {
      expect(b.count).toBeGreaterThanOrEqual(BOOK_QUIZ_MIN)
      expect(byBook(b.slug, 'mixed')).toHaveLength(b.count)
    }
    const order = BOOKS.map((b) => b.slug).filter((slug) => books.some((b) => b.slug === slug))
    expect(books.map((b) => b.slug)).toEqual(order)
  })

  it('keeps a book quiz to that book and the difficulty', () => {
    for (const difficulty of DIFFICULTIES) {
      const qs = pickLearn({ categories: [], length: 20, difficulty, book: 'genesis' })
      expect(qs.length).toBeGreaterThan(0)
      for (const q of qs) {
        expect(bookOf(questionById(q.id)!)).toBe('genesis')
        expect(DIFFICULTY_LEVELS[difficulty]).toContain(q.level)
      }
    }
  })

  it('accepts a ready book with no categories, and rejects other books', () => {
    const base = { categories: [], length: 10, difficulty: 'mixed' }
    expect(LearnSettingsSchema.safeParse({ ...base, book: 'genesis' }).success).toBe(true)
    expect(LearnSettingsSchema.safeParse({ ...base, book: 'nowhere' }).success).toBe(false)
    expect(LearnSettingsSchema.safeParse({ ...base, book: 42 }).success).toBe(false)
  })

  it('remembers a stored book', () => {
    expect(
      parseSettings({ categories: ['bible'], length: 10, difficulty: 'easy', book: 'genesis' })
        .book,
    ).toBe('genesis')
    expect(
      parseSettings({ categories: ['bible'], length: 10, difficulty: 'easy', book: '../x' }).book,
    ).toBeUndefined()
  })
})

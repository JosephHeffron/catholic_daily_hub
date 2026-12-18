import { describe, expect, it } from 'vitest'
import { POST as learn } from '@/app/api/quiz/learn/route'
import { byFilter, questionById } from '@/lib/quiz/bank'
import { learnCounts, pickLearn } from '@/lib/quiz/learn'
import { CATEGORY_IDS, DIFFICULTIES, type CategoryId, type Difficulty } from '@/lib/quiz/meta'

/** mulberry32, so a test's "random" picks are repeatable. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('pickLearn', () => {
  it('keeps to the chosen topics and difficulty, with no repeats, easiest first', () => {
    const cases: [CategoryId[], Difficulty][] = [
      [['saints'], 'easy'],
      [['bible', 'latin'], 'hard'],
      [['teaching'], 'medium'],
      [[...CATEGORY_IDS], 'mixed'],
    ]
    for (const [cats, d] of cases) {
      const levels = { easy: [1, 2], medium: [3], hard: [4, 5], mixed: [1, 2, 3, 4, 5] }[d]
      const qs = pickLearn(cats, d, 20, seeded(7))
      expect(qs.length).toBe(Math.min(20, byFilter(cats, d).length))
      expect(new Set(qs.map(q => q.id)).size).toBe(qs.length)
      for (const q of qs) {
        expect(cats).toContain(q.category)
        expect(levels).toContain(q.level)
      }
      expect(qs.map(q => q.level)).toEqual([...qs.map(q => q.level)].sort((a, b) => a - b))
    }
  })

  it('returns all there are when fewer match than asked', () => {
    expect(pickLearn(['teaching'], 'medium', 20).length).toBe(8)
  })

  it('spreads Mixed across every level', () => {
    const qs = pickLearn([...CATEGORY_IDS], 'mixed', 5, seeded(3))
    expect(qs.map(q => q.level)).toEqual([1, 2, 3, 4, 5])
    const ten = pickLearn(['prayers'], 'mixed', 10, seeded(3))
    for (let l = 1; l <= 5; l++) expect(ten.filter(q => q.level === l)).toHaveLength(2)
  })

  it('is repeatable with the same random source and varies with another', () => {
    const a = pickLearn([...CATEGORY_IDS], 'easy', 10, seeded(1)).map(q => q.id)
    expect(pickLearn([...CATEGORY_IDS], 'easy', 10, seeded(1)).map(q => q.id)).toEqual(a)
    expect(pickLearn([...CATEGORY_IDS], 'easy', 10, seeded(2)).map(q => q.id)).not.toEqual(a)
  })

  it('counts what matches each topic and difficulty', () => {
    const counts = learnCounts()
    for (const c of CATEGORY_IDS) for (const d of DIFFICULTIES) expect(counts[c][d]).toBe(byFilter([c], d).length)
    expect(counts.saints.mixed).toBe(counts.saints.easy + counts.saints.medium + counts.saints.hard)
  })
})

describe('POST /api/quiz/learn', () => {
  const post = (body: unknown) =>
    learn(new Request('http://localhost/api/quiz/learn', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }))

  it('returns questions without their answers', async () => {
    const res = await post({ categories: ['saints', 'bible'], difficulty: 'easy', count: 10 })
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    const text = await res.text()
    expect(text).not.toMatch(/"(answer|explanation|source|link|context)"\s*:/)
    const { questions } = JSON.parse(text) as { questions: { id: string; category: string; options: string[] }[] }
    expect(questions).toHaveLength(10)
    for (const q of questions) {
      expect(['saints', 'bible']).toContain(q.category)
      expect(questionById(q.id)?.options).toEqual(q.options)
    }
  })

  it('refuses bad settings', async () => {
    for (const body of [
      { categories: [], difficulty: 'easy', count: 5 },
      { categories: ['astrology'], difficulty: 'easy', count: 5 },
      { categories: ['saints', 'saints'], difficulty: 'easy', count: 5 },
      { categories: ['saints'], difficulty: 'impossible', count: 5 },
      { categories: ['saints'], difficulty: 'easy', count: 7 },
      { categories: ['saints'], difficulty: 'easy', count: 1000 },
    ]) {
      expect((await post(body)).status, JSON.stringify(body)).toBe(400)
    }
    const notJson = await learn(new Request('http://localhost/api/quiz/learn', { method: 'POST', body: 'x' }))
    expect(notJson.status).toBe(400)
  })
})

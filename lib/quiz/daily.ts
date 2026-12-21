import { QUESTIONS, type Question } from '@/lib/quiz/bank'
import { CATEGORY_IDS, type CategoryId } from '@/lib/quiz/meta'
import { dayNumber, toISODate } from '@/lib/utils/date'

// Unit 24: the Daily Quiz. Everyone gets the same five questions on a calendar day in
// SITE_TIMEZONE (the caller passes todayInZone()). Pure and deterministic: no storage needed.
//
// Day k (days since 1970-01-01) asks one question at each level L = 1..5:
// - its category is CATEGORY_IDS[(k + 3L) mod 8]. 3 is coprime with 8, so the five
//   categories are always different, and they rotate from day to day;
// - each (category, level) cell is therefore visited once every 8 days, and each visit
//   takes the next question in the cell's fixed order (`cellOrder`), so nothing repeats
//   until the whole cell has been asked (16 questions a cell = 128 days).

const STEP = 3

/** FNV-1a: a stable order for a cell that doesn't depend on the order of the JSON file. */
function hash(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

const CELLS = new Map<string, Question[]>()
for (const q of QUESTIONS) {
  const key = `${q.category}:${q.level}`
  const cell = CELLS.get(key) ?? []
  cell.push(q)
  CELLS.set(key, cell)
}
for (const cell of CELLS.values())
  cell.sort((a, b) => hash(a.id) - hash(b.id) || a.id.localeCompare(b.id))

export function cellOrder(category: CategoryId, level: number): Question[] {
  return CELLS.get(`${category}:${level}`) ?? []
}

const mod = (a: number, n: number) => ((a % n) + n) % n

/** The category asked at `level` (1–5) on day number `k`. */
export function dailyCategory(k: number, level: number): CategoryId {
  return CATEGORY_IDS[mod(k + STEP * level, CATEGORY_IDS.length)]
}

export type DailyQuiz = { date: string; ids: string[] }

export function dailyQuiz(date: Date): DailyQuiz {
  const k = dayNumber(date)
  const visit = Math.floor(k / CATEGORY_IDS.length)
  const ids: string[] = []
  for (let level = 1; level <= 5; level++) {
    const cell = cellOrder(dailyCategory(k, level), level)
    if (cell.length === 0)
      throw new Error(`dailyQuiz: no level ${level} questions in ${dailyCategory(k, level)}`)
    ids.push(cell[mod(visit, cell.length)].id)
  }
  return { date: toISODate(date), ids }
}

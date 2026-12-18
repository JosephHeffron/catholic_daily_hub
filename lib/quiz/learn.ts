import { byFilter, type Question } from '@/lib/quiz/bank'
import { CATEGORY_IDS, DIFFICULTIES, DIFFICULTY_LEVELS, type CategoryId, type Difficulty } from '@/lib/quiz/meta'

// Unit 25: Learn picks random questions from the shared bank. SERVER ONLY (uses bank.ts).

function shuffle<T>(items: T[], rand: () => number): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * `count` random questions (or all there are, if fewer) from the chosen categories and
 * difficulty, with no repeats, easiest first. Mixed takes them in turn from each level, so
 * a short quiz still spans easy to hard.
 */
export function pickLearn(
  categories: readonly CategoryId[],
  difficulty: Difficulty,
  count: number,
  rand: () => number = Math.random,
): Question[] {
  const pool = shuffle(byFilter(categories, difficulty), rand)
  let picked: Question[]
  if (difficulty === 'mixed') {
    const byLevel = DIFFICULTY_LEVELS.mixed.map(level => pool.filter(q => q.level === level))
    picked = []
    for (let round = 0; picked.length < count && byLevel.some(l => l.length > round); round++) {
      for (const level of byLevel) {
        if (picked.length < count && level[round]) picked.push(level[round])
      }
    }
  } else {
    picked = pool.slice(0, count)
  }
  return picked.sort((a, b) => a.level - b.level)
}

/** How many questions match each category and difficulty, for the settings screen. */
export function learnCounts(): Record<CategoryId, Record<Difficulty, number>> {
  return Object.fromEntries(
    CATEGORY_IDS.map(c => [c, Object.fromEntries(DIFFICULTIES.map(d => [d, byFilter([c], d).length]))]),
  ) as Record<CategoryId, Record<Difficulty, number>>
}

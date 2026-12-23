import { questionById, type Question } from '@/lib/quiz/bank'
import { dailyQuiz } from '@/lib/quiz/daily'
import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { todayInZone } from '@/lib/utils/date'

/**
 * Today's questions, the same for everyone. The assignment is a pure function of the date, and
 * is also cached for two days (in Redis when configured), so a deploy that adds questions
 * mid-day doesn't change it. Server only: the questions hold their answers.
 */
export async function todaysQuestions(): Promise<{ date: string; questions: Question[] }> {
  const quiz = dailyQuiz(todayInZone())
  const key = `quiz:daily:${quiz.date}`
  const cached = await cacheGet<string[]>(key).catch(() => null)
  const fromCache = cached?.map(questionById)
  if (fromCache && fromCache.length === 5 && fromCache.every((q) => q !== null)) {
    return { date: quiz.date, questions: fromCache as Question[] }
  }
  await cacheSet(key, quiz.ids, 2 * 24 * 3600).catch(() => {})
  return { date: quiz.date, questions: quiz.ids.map((id) => questionById(id) as Question) }
}

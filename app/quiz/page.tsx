import Link from 'next/link'
import DailyQuiz from '@/components/DailyQuiz'
import { publicQuestion, questionById, type Question } from '@/lib/quiz/bank'
import { dailyQuiz } from '@/lib/quiz/daily'
import { longDate } from '@/lib/quiz/share'
import { siteUrl } from '@/lib/config/site'
import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { todayInZone } from '@/lib/utils/date'

export const revalidate = 900

export const metadata = {
  title: 'Daily Catholic Quiz — Catholic Daily Hub',
  description: 'Five questions a day on the Bible, the saints, prayers, Church history and more, from easy to very hard.',
}

/**
 * Today's questions. The assignment is a pure function of the date, and is also cached for
 * two days (in Redis when configured), so a deploy that adds questions mid-day doesn't change it.
 */
async function todaysQuestions(): Promise<{ date: string; questions: Question[] }> {
  const quiz = dailyQuiz(todayInZone())
  const key = `quiz:daily:${quiz.date}`
  const cached = await cacheGet<string[]>(key).catch(() => null)
  const fromCache = cached?.map(questionById)
  if (fromCache && fromCache.length === 5 && fromCache.every(q => q !== null)) {
    return { date: quiz.date, questions: fromCache as Question[] }
  }
  await cacheSet(key, quiz.ids, 2 * 24 * 3600).catch(() => {})
  return { date: quiz.date, questions: quiz.ids.map(id => questionById(id) as Question) }
}

export default async function QuizPage() {
  const { date, questions } = await todaysQuestions()
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-3xl md:text-4xl font-semibold">Daily Quiz</h1>
        <p className="mt-1 text-sm text-soft">
          {longDate(date)} · Five questions, from easy to very hard. One try a day; the quiz changes at midnight
          Eastern time. Want more?{' '}
          <Link href="/learn" className="text-link underline hover:no-underline">
            Practise in Learn
          </Link>
          .
        </p>
      </div>
      <DailyQuiz date={date} questions={questions.map(publicQuestion)} shareUrl={`${siteUrl()}/quiz`} />
    </div>
  )
}

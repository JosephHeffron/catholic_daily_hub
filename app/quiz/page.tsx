import Link from 'next/link'
import PageHeader from '@/components/PageHeader'
import DailyQuiz from '@/components/DailyQuiz'
import { publicQuestion } from '@/lib/quiz/bank'
import { longDate } from '@/lib/quiz/share'
import { todaysQuestions } from '@/lib/quiz/today'
import { siteUrl } from '@/lib/config/site'
import { siteTimeZone } from '@/lib/utils/date'

export const revalidate = 900

export const metadata = {
  title: 'Daily Catholic Quiz — Catholic Daily Hub',
  description:
    'Five questions a day on the Bible, the saints, prayers, Church history and more, from easy to very hard.',
}

export default async function QuizPage() {
  const { date, questions } = await todaysQuestions()
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader eyebrow="Quizzes" title="Daily Quiz">
        <p>
          {longDate(date)} · Five questions, from easy to very hard. One try a day; the quiz changes
          at midnight Eastern time. Want more?{' '}
          <Link href="/learn" className="text-link underline hover:no-underline">
            Practice in Learn
          </Link>
          .
        </p>
      </PageHeader>
      <DailyQuiz
        key={date}
        date={date}
        timeZone={siteTimeZone()}
        questions={questions.map(publicQuestion)}
        shareUrl={siteUrl()}
      />
    </div>
  )
}

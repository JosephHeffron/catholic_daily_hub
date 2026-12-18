import Link from 'next/link'
import LearnQuiz from '@/components/LearnQuiz'
import { learnCounts } from '@/lib/quiz/learn'

export const metadata = {
  title: 'Learn — Catholic Quiz — Catholic Daily Hub',
  description:
    'Practise as often as you like: choose topics such as the Bible, saints, prayers or Latin, a difficulty and a length.',
}

export default function LearnPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-3xl md:text-4xl font-semibold">Learn</h1>
        <p className="mt-1 text-sm text-soft">
          Practise with questions from the same bank as the{' '}
          <Link href="/quiz" className="text-link underline hover:no-underline">
            Daily Quiz
          </Link>
          , as often as you like. Every answer comes with an explanation and a source.
        </p>
      </div>
      <LearnQuiz counts={learnCounts()} />
    </div>
  )
}

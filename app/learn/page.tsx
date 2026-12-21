import { Suspense } from 'react'
import PageHeader from '@/components/PageHeader'
import LearnQuiz from '@/components/LearnQuiz'
import { quizBooks } from '@/lib/quiz/bank'

export const metadata = {
  title: 'Learn: Catholic Quizzes — Catholic Daily Hub',
  description:
    'Practice with random questions on the Bible, prayers, the saints, Church history, Latin and Catholic teaching. Choose the categories or one book of the Bible, the length and the difficulty.',
}

export default function LearnPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader eyebrow="Quizzes" title="Learn">
        <p>
          Choose the categories or one book of the Bible, the number of questions and the
          difficulty. Each answer comes with an explanation, and you can take as many quizzes as you
          like.
        </p>
      </PageHeader>
      <Suspense fallback={<div className="card min-h-[28rem] p-4 md:p-6" aria-busy="true" />}>
        <LearnQuiz books={quizBooks()} />
      </Suspense>
    </div>
  )
}

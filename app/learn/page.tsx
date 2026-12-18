import LearnQuiz from '@/components/LearnQuiz'

export const metadata = {
  title: 'Learn: Catholic Quizzes — Catholic Daily Hub',
  description:
    'Practise with random questions on the Bible, prayers, the saints, Church history, Latin and Catholic teaching. Choose the categories, length and difficulty.',
}

export default function LearnPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-3xl md:text-4xl font-semibold">Learn</h1>
        <p className="mt-1 text-sm text-soft">
          Choose the categories, the number of questions and the difficulty. Each answer comes with an explanation, and you
          can take as many quizzes as you like.
        </p>
      </div>
      <LearnQuiz />
    </div>
  )
}

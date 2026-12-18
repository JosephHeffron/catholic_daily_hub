import Link from 'next/link'
import type { Answered } from '@/lib/quiz/attempt'

/** The answered questions, with ✅/❌, the answer and the explanation (Daily Quiz and Learn). */
export default function QuizRecap({ answers }: { answers: readonly Answered[] }) {
  return (
    <ol className="mt-3 space-y-4">
      {answers.map((a, i) => (
        <li key={a.id} className="border-t border-line pt-3 first:border-t-0 first:pt-0">
          <p className="font-medium">
            <span aria-hidden="true">{a.correct ? '✅' : '❌'} </span>
            <span className="sr-only">{a.correct ? 'Correct: ' : 'Not correct: '}</span>
            {i + 1}. {a.question}
          </p>
          <p className="mt-1 text-sm">
            Answer: <strong>{a.options[a.answer]}</strong>
            {a.correct ? null : <span className="text-soft"> (you chose {a.options[a.choice]})</span>}
          </p>
          <p className="mt-1 text-sm text-soft">{a.explanation}</p>
          {a.link ? (
            <p className="mt-1 text-sm">
              {a.link.startsWith('/') ? (
                <Link href={a.link} className="text-link underline hover:no-underline">
                  Learn more: {a.source}
                </Link>
              ) : (
                <a href={a.link} className="text-link underline hover:no-underline" rel="noopener">
                  Learn more: {a.source}
                </a>
              )}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  )
}

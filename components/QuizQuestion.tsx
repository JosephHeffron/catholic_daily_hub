'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { categoryLabel, LEVEL_LABELS, type Marked, type PublicQuestion } from '@/lib/quiz/meta'

export type QuestionResult = Marked & { choice: number }

/** Asks the server to mark a choice. Throws on a network or server error. */
export async function checkAnswer(id: string, choice: number): Promise<Marked> {
  const res = await fetch('/api/quiz/check', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id, choice }),
  })
  if (!res.ok) throw new Error(`check failed: ${res.status}`)
  return (await res.json()) as Marked
}

const LETTERS = ['A', 'B', 'C', 'D']

/**
 * One multiple-choice question, shared by the Daily Quiz and Learn. Choosing an option
 * calls `onAnswer` (which marks it on the server); once marked, the options lock and the
 * explanation shows, with `nextLabel` to go on.
 */
export default function QuizQuestion({
  question,
  index,
  total,
  result,
  onAnswer,
  onNext,
  nextLabel,
  focusOnMount = false,
}: {
  question: Pick<PublicQuestion, 'id' | 'question' | 'options'> &
    Partial<Pick<PublicQuestion, 'category' | 'level'>>
  index: number
  total: number
  result: QuestionResult | null
  onAnswer: (choice: number) => Promise<void>
  onNext: () => void
  nextLabel: string
  /** Move focus to the question when it appears (after the visitor pressed Next). */
  focusOnMount?: boolean
}) {
  const [pending, setPending] = useState<number | null>(null)
  const [error, setError] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const feedbackRef = useRef<HTMLDivElement>(null)

  // Give it a key per question, so each one mounts afresh.
  useEffect(() => {
    if (focusOnMount) headingRef.current?.focus()
  }, [focusOnMount])

  async function choose(choice: number) {
    if (result || pending !== null) return
    setPending(choice)
    setError(false)
    try {
      await onAnswer(choice)
      requestAnimationFrame(() => feedbackRef.current?.focus())
    } catch {
      setError(true)
    } finally {
      setPending(null)
    }
  }

  const answered = result !== null
  const levelLabel = question.level ? LEVEL_LABELS[question.level - 1] : null

  return (
    <div className="quiz-fade space-y-4">
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
          <p className="font-medium">
            Question {index + 1} of {total}
          </p>
          <p className="text-muted">
            {question.category ? categoryLabel(question.category) : null}
            {question.category && levelLabel ? ' · ' : null}
            {levelLabel}
          </p>
        </div>
        <div className="mt-2 flex gap-1" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={`h-1.5 flex-1 rounded-full ${i <= index ? 'bg-accent' : 'bg-inset'}`}
            />
          ))}
        </div>
      </div>

      <h2
        ref={headingRef}
        tabIndex={-1}
        className="font-serif text-2xl leading-snug outline-none md:text-3xl"
      >
        {question.question}
      </h2>

      <ul className="grid gap-2">
        {question.options.map((opt, i) => {
          const isAnswer = answered && result.answer === i
          const isWrongChoice = answered && result.choice === i && !result.correct
          const state = isAnswer
            ? 'border-accent bg-accent text-accent-ink'
            : isWrongChoice
              ? 'border-fg border-dashed'
              : answered
                ? 'border-line text-soft'
                : 'border-line hover:bg-inset'
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => choose(i)}
                aria-disabled={answered || pending !== null}
                className={`flex w-full items-start gap-3 rounded-xl border-2 px-4 py-3 text-left text-base transition-colors ${state} ${answered ? 'cursor-default' : ''}`}
              >
                <span aria-hidden="true" className="mt-0.5 w-5 shrink-0 font-semibold">
                  {isAnswer ? '✓' : isWrongChoice ? '✗' : LETTERS[i]}
                </span>
                <span className="flex-1">
                  {opt}
                  {isAnswer ? <span className="sr-only"> (correct answer)</span> : null}
                  {isWrongChoice ? (
                    <span className="sr-only"> (your answer, not correct)</span>
                  ) : null}
                  {pending === i ? <span className="ml-2 text-sm">Checking…</span> : null}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <div aria-live="polite">
        {error ? (
          <p role="alert" className="rounded-xl border border-line bg-inset p-3 text-sm">
            Couldn’t check your answer. Check your connection and try again.
          </p>
        ) : null}
        {answered ? (
          <div
            ref={feedbackRef}
            tabIndex={-1}
            className="space-y-2 rounded-xl border border-line bg-inset p-4 outline-none"
          >
            <p className="font-semibold">
              {result.correct
                ? 'Correct!'
                : `Not quite. The answer is ${question.options[result.answer]}.`}
            </p>
            <p>{result.explanation}</p>
            {result.context ? <p className="text-sm italic text-soft">{result.context}</p> : null}
            <p className="text-sm text-soft">
              Source: {result.source}
              {result.link ? (
                <>
                  {' · '}
                  {result.link.startsWith('/') ? (
                    <Link href={result.link} className="text-link underline hover:no-underline">
                      Learn more
                    </Link>
                  ) : (
                    <a
                      href={result.link}
                      className="text-link underline hover:no-underline"
                      rel="noopener"
                    >
                      Learn more
                    </a>
                  )}
                </>
              ) : null}
            </p>
          </div>
        ) : null}
      </div>

      {answered ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onNext}
            className="rounded-full bg-accent px-6 py-3 font-semibold text-accent-ink hover:opacity-90"
          >
            {nextLabel}
          </button>
        </div>
      ) : null}
    </div>
  )
}

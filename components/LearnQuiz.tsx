'use client'

import Link from 'next/link'
import { useState } from 'react'
import QuizQuestion, { checkAnswer, type QuestionResult } from '@/components/QuizQuestion'
import {
  CATEGORIES,
  CATEGORY_IDS,
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  LEARN_LENGTHS,
  categoryLabel,
  type CategoryId,
  type Difficulty,
  type PublicQuestion,
} from '@/lib/quiz/meta'
import { percent } from '@/lib/quiz/share'

type Counts = Record<CategoryId, Record<Difficulty, number>>
type Settings = { categories: CategoryId[]; difficulty: Difficulty; count: number }
type Round = { questions: PublicQuestion[]; results: (QuestionResult | null)[]; step: number; moved: boolean }

/** Asks the server for a new set of questions (no answers). Throws on a network or server error. */
async function fetchQuestions(s: Settings): Promise<PublicQuestion[]> {
  const res = await fetch('/api/quiz/learn', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(s),
  })
  if (!res.ok) throw new Error(`learn failed: ${res.status}`)
  return ((await res.json()) as { questions: PublicQuestion[] }).questions
}

/**
 * Learn (Unit 25): choose topics, difficulty and length, then practise with random questions
 * from the shared bank. Nothing is stored; a refresh returns to the settings.
 */
export default function LearnQuiz({ counts }: { counts: Counts }) {
  const [settings, setSettings] = useState<Settings>({ categories: [...CATEGORY_IDS], difficulty: 'mixed', count: 10 })
  const [round, setRound] = useState<Round | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)

  async function start(s: Settings) {
    setLoading(true)
    setError(false)
    try {
      const questions = await fetchQuestions(s)
      setRound({ questions, results: questions.map(() => null), step: 0, moved: true })
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  if (!round) {
    return (
      <LearnSettings
        counts={counts}
        settings={settings}
        onChange={setSettings}
        onStart={() => start(settings)}
        loading={loading}
        error={error}
      />
    )
  }

  const { questions, results, step } = round
  if (step >= questions.length) {
    return (
      <LearnSummary
        questions={questions}
        results={results as QuestionResult[]}
        onAgain={() => start(settings)}
        onSettings={() => setRound(null)}
        loading={loading}
        error={error}
      />
    )
  }

  const q = questions[step]
  async function answer(choice: number) {
    const marked = await checkAnswer(q.id, choice)
    setRound(r => (r ? { ...r, results: r.results.map((x, i) => (i === step ? { ...marked, choice } : x)) } : r))
  }

  return (
    <div className="card p-4 md:p-6">
      <QuizQuestion
        key={`${step}-${q.id}`}
        question={q}
        index={step}
        total={questions.length}
        result={results[step]}
        onAnswer={answer}
        onNext={() => setRound(r => (r ? { ...r, step: r.step + 1, moved: true } : r))}
        nextLabel={step === questions.length - 1 ? 'See my results' : 'Next question'}
        focusOnMount={round.moved}
      />
    </div>
  )
}

const chip = 'rounded-full border-2 px-4 py-2 text-sm font-medium transition-colors'
const chipOn = 'border-lit bg-lit text-lit-ink'
const chipOff = 'border-line hover:bg-inset'

function LearnSettings({
  counts,
  settings,
  onChange,
  onStart,
  loading,
  error,
}: {
  counts: Counts
  settings: Settings
  onChange: (s: Settings) => void
  onStart: () => void
  loading: boolean
  error: boolean
}) {
  const { categories, difficulty } = settings
  const available = (cats: CategoryId[], d: Difficulty) => cats.reduce((n, c) => n + counts[c][d], 0)
  const matching = available(categories, difficulty)
  const allOn = categories.length === CATEGORY_IDS.length

  // Keep the length within what's available: the largest allowed length, at most the one chosen.
  function update(next: Partial<Settings>) {
    const s = { ...settings, ...next }
    const max = available(s.categories, s.difficulty)
    const allowed = LEARN_LENGTHS.filter(n => n <= max)
    const count = allowed.includes(s.count as (typeof LEARN_LENGTHS)[number])
      ? s.count
      : (allowed.filter(n => n <= s.count).at(-1) ?? allowed.at(-1) ?? LEARN_LENGTHS[0])
    onChange({ ...s, count })
  }

  // With every topic on, tapping one picks just that topic.
  function toggle(id: CategoryId) {
    if (allOn) return update({ categories: [id] })
    const on = categories.includes(id)
    if (on && categories.length === 1) return
    update({ categories: on ? categories.filter(c => c !== id) : CATEGORY_IDS.filter(c => c === id || categories.includes(c)) })
  }

  return (
    <form
      className="card space-y-6 p-4 md:p-6"
      onSubmit={e => {
        e.preventDefault()
        onStart()
      }}
    >
      <fieldset>
        <legend className="text-lg font-semibold">Topics</legend>
        <p className="text-sm text-soft">All are on to start. Tap a topic to choose just that one, then add others.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={allOn}
            onClick={() => update({ categories: [...CATEGORY_IDS] })}
            className={`${chip} ${allOn ? chipOn : chipOff}`}
          >
            All topics
          </button>
          {CATEGORIES.map(c => {
            const on = categories.includes(c.id)
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(c.id)}
                className={`${chip} ${on ? chipOn : chipOff}`}
              >
                {c.label}
              </button>
            )
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-lg font-semibold">Difficulty</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {DIFFICULTIES.map(d => (
            <label key={d} className={`${chip} cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 ${difficulty === d ? chipOn : chipOff}`}>
              <input
                type="radio"
                name="difficulty"
                value={d}
                checked={difficulty === d}
                onChange={() => update({ difficulty: d })}
                className="sr-only"
              />
              {DIFFICULTY_LABELS[d]}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-lg font-semibold">Number of questions</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {LEARN_LENGTHS.map(n => {
            const disabled = n > matching
            return (
              <label
                key={n}
                className={`${chip} has-[:focus-visible]:outline has-[:focus-visible]:outline-2 ${
                  settings.count === n ? chipOn : chipOff
                } ${disabled ? 'cursor-not-allowed border-dashed text-muted hover:bg-transparent' : 'cursor-pointer'}`}
              >
                <input
                  type="radio"
                  name="count"
                  value={n}
                  checked={settings.count === n}
                  disabled={disabled}
                  onChange={() => update({ count: n })}
                  className="sr-only"
                />
                {n}
              </label>
            )
          })}
        </div>
        <p className="mt-2 text-sm text-soft" aria-live="polite">
          {matching} questions match.
          {matching < LEARN_LENGTHS.at(-1)! ? ' Choose more topics or another difficulty for a longer quiz.' : ''}
        </p>
      </fieldset>

      {error ? (
        <p role="alert" className="rounded-xl border border-line bg-inset p-3 text-sm">
          Couldn’t load the questions. Check your connection and try again.
        </p>
      ) : null}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-xl bg-lit px-5 py-3 font-semibold text-lit-ink hover:opacity-90 disabled:opacity-70 sm:w-auto"
      >
        {loading ? 'Loading…' : 'Start'}
      </button>
    </form>
  )
}

function LearnSummary({
  questions,
  results,
  onAgain,
  onSettings,
  loading,
  error,
}: {
  questions: PublicQuestion[]
  results: QuestionResult[]
  onAgain: () => void
  onSettings: () => void
  loading: boolean
  error: boolean
}) {
  const total = questions.length
  const got = results.filter(r => r.correct).length
  const byCategory = CATEGORY_IDS.map(c => {
    const idx = questions.flatMap((q, i) => (q.category === c ? [i] : []))
    return { id: c, total: idx.length, got: idx.filter(i => results[i].correct).length }
  }).filter(c => c.total > 0)
  const missed = questions.flatMap((q, i) => (results[i].correct ? [] : [{ q, r: results[i] }]))

  return (
    <div className="quiz-fade space-y-4">
      <section className="card space-y-3 p-4 text-center md:p-6" aria-labelledby="learn-result">
        <h2 id="learn-result" className="text-lg font-semibold">
          Your results
        </h2>
        <p className="font-serif text-6xl font-semibold">
          {got}/{total}
        </p>
        <p className="text-2xl tracking-widest break-all" aria-hidden="true">
          {results.map(r => (r.correct ? '✅' : '❌')).join('')}
        </p>
        <p className="text-xl text-soft">{percent(got, total)}%</p>
        {byCategory.length > 1 ? (
          <ul className="mx-auto max-w-sm divide-y divide-line text-left text-sm" aria-label="By topic">
            {byCategory.map(c => (
              <li key={c.id} className="flex justify-between py-1.5">
                <span>{categoryLabel(c.id)}</span>
                <span className="font-medium">
                  {c.got}/{c.total}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onAgain}
            disabled={loading}
            className="rounded-xl bg-lit px-5 py-3 font-semibold text-lit-ink hover:opacity-90 disabled:opacity-70"
          >
            {loading ? 'Loading…' : 'Try again with new questions'}
          </button>
          <button type="button" onClick={onSettings} className="rounded-xl border-2 border-line px-5 py-3 font-semibold hover:bg-inset">
            Change settings
          </button>
        </div>
        {error ? (
          <p role="alert" className="rounded-xl border border-line bg-inset p-3 text-sm">
            Couldn’t load the questions. Check your connection and try again.
          </p>
        ) : null}
      </section>

      {missed.length > 0 ? (
        <section className="card p-4 md:p-6" aria-labelledby="learn-review">
          <h2 id="learn-review" className="text-lg font-semibold">
            Review
          </h2>
          <ol className="mt-3 space-y-4">
            {missed.map(({ q, r }) => (
              <li key={q.id} className="border-t border-line pt-3 first:border-t-0 first:pt-0">
                <p className="font-medium">{q.question}</p>
                <p className="mt-1 text-sm">
                  Answer: <strong>{q.options[r.answer]}</strong>
                  <span className="text-soft"> (you chose {q.options[r.choice]})</span>
                </p>
                <p className="mt-1 text-sm text-soft">{r.explanation}</p>
                {r.link ? (
                  <p className="mt-1 text-sm">
                    <Link href={r.link} className="text-link underline hover:no-underline">
                      Learn more: {r.source}
                    </Link>
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-soft">Source: {r.source}</p>
                )}
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <p className="text-center text-soft">You got every one right. Try a harder level!</p>
      )}
    </div>
  )
}

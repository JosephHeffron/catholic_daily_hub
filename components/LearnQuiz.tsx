'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import QuizQuestion, { checkAnswer } from '@/components/QuizQuestion'
import QuizRecap from '@/components/QuizRecap'
import type { Answered } from '@/lib/quiz/attempt'
import {
  CATEGORIES,
  CATEGORY_IDS,
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  LEARN_LENGTHS,
  categoryLabel,
  type CategoryId,
  type Difficulty,
  type LearnLength,
  type LearnSettings,
  type PublicQuestion,
  DEFAULT_SETTINGS,
  parseSettings,
} from '@/lib/quiz/meta'
import { percent, performance } from '@/lib/quiz/share'
import { createStoredValue } from '@/lib/storedValue'

const settingsStore = createStoredValue<LearnSettings>('learn:settings', DEFAULT_SETTINGS, {
  parse: raw => parseSettings(JSON.parse(raw)),
  stringify: v => JSON.stringify(v),
})

const DIFFICULTY_HINTS: Record<Difficulty, string> = {
  easy: 'Easy and easy-to-moderate questions',
  medium: 'Moderate questions',
  hard: 'Difficult and very difficult questions',
  mixed: 'All levels',
}

const noop = () => () => {}
const useHydrated = () => useSyncExternalStore(noop, () => true, () => false)

type Phase =
  | { kind: 'setup' }
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'playing'; questions: PublicQuestion[]; answers: Answered[]; step: number | null; moved: boolean }

async function fetchQuestions(settings: LearnSettings): Promise<PublicQuestion[]> {
  const res = await fetch('/api/learn', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(settings),
  })
  if (!res.ok) throw new Error(`learn failed: ${res.status}`)
  const { questions } = (await res.json()) as { questions: PublicQuestion[] }
  if (!questions.length) throw new Error('no questions')
  return questions
}

/**
 * Unit 25: random quizzes from the Daily Quiz's bank, as many as you like. The settings are
 * remembered in localStorage; a quiz in progress is not.
 */
export default function LearnQuiz() {
  const hydrated = useHydrated()
  const settings = settingsStore.useValue()
  const [phase, setPhase] = useState<Phase>({ kind: 'setup' })

  if (!hydrated) return <div className="card min-h-[28rem] p-4 md:p-6" aria-busy="true" />

  async function start(next: LearnSettings) {
    settingsStore.write(next)
    setPhase({ kind: 'loading' })
    try {
      const questions = await fetchQuestions(next)
      setPhase({ kind: 'playing', questions, answers: [], step: null, moved: true })
    } catch {
      setPhase({ kind: 'error' })
    }
  }

  if (phase.kind === 'setup') return <SetupForm initial={settings} onStart={start} />

  if (phase.kind === 'loading') {
    return (
      <div className="card p-4 md:p-6" aria-busy="true">
        <p role="status">Choosing your questions…</p>
      </div>
    )
  }

  if (phase.kind === 'error') {
    return (
      <div className="card space-y-3 p-4 md:p-6">
        <p role="alert">Couldn’t load the questions. Check your connection and try again.</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => start(settings)} className="rounded-xl bg-lit px-5 py-3 font-semibold text-lit-ink hover:opacity-90">
            Try again
          </button>
          <button type="button" onClick={() => setPhase({ kind: 'setup' })} className="rounded-xl border-2 border-line px-5 py-3 font-semibold hover:bg-inset">
            Change settings
          </button>
        </div>
      </div>
    )
  }

  const { questions, answers } = phase
  const shown = phase.step ?? answers.length
  if (shown >= questions.length) {
    return (
      <LearnSummary
        answers={answers}
        settings={settings}
        onAgain={() => start(settings)}
        onChange={() => setPhase({ kind: 'setup' })}
      />
    )
  }
  const q = questions[shown]

  async function answer(choice: number) {
    const marked = await checkAnswer(q.id, choice)
    setPhase(p =>
      p.kind === 'playing'
        ? { ...p, answers: [...p.answers, { ...marked, id: q.id, choice, question: q.question, options: q.options }], step: shown }
        : p,
    )
  }

  return (
    <div className="card space-y-4 p-4 md:p-6">
      {questions.length < settings.length ? (
        <p className="rounded-xl border border-line bg-inset p-3 text-sm">
          Only {questions.length} questions match your choices, so this quiz is shorter. Add categories or choose Mixed
          for more.
        </p>
      ) : null}
      <QuizQuestion
        key={q.id}
        question={q}
        index={shown}
        total={questions.length}
        result={answers[shown] ?? null}
        onAnswer={answer}
        onNext={() => setPhase(p => (p.kind === 'playing' ? { ...p, step: null, moved: true } : p))}
        nextLabel={shown === questions.length - 1 ? 'See my score' : 'Next question'}
        focusOnMount={phase.moved}
      />
    </div>
  )
}

function SetupForm({ initial, onStart }: { initial: LearnSettings; onStart: (s: LearnSettings) => void }) {
  const [categories, setCategories] = useState<CategoryId[]>(initial.categories)
  const [length, setLength] = useState<LearnLength>(initial.length)
  const [difficulty, setDifficulty] = useState<Difficulty>(initial.difficulty)
  const none = categories.length === 0

  function toggle(id: CategoryId) {
    setCategories(list => (list.includes(id) ? list.filter(c => c !== id) : CATEGORY_IDS.filter(c => c === id || list.includes(c))))
  }

  const choice = 'flex cursor-pointer items-center gap-3 rounded-xl border-2 border-line px-4 py-3 hover:bg-inset has-[:checked]:border-lit'
  const small = 'rounded-lg border border-line px-3 py-1 text-sm hover:bg-inset'

  return (
    <form
      className="card space-y-6 p-4 md:p-6"
      onSubmit={e => {
        e.preventDefault()
        if (!none) onStart({ categories, length, difficulty })
      }}
    >
      <fieldset>
        <legend className="text-lg font-semibold">Categories</legend>
        <div className="mt-2 flex gap-2">
          <button type="button" className={small} onClick={() => setCategories([...CATEGORY_IDS])}>
            Select all
          </button>
          <button type="button" className={small} onClick={() => setCategories([])}>
            Clear
          </button>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {CATEGORIES.map(c => (
            <label key={c.id} className={choice}>
              <input type="checkbox" className="h-5 w-5" checked={categories.includes(c.id)} onChange={() => toggle(c.id)} />
              {c.label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-lg font-semibold">Number of questions</legend>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {LEARN_LENGTHS.map(n => (
            <label key={n} className={`${choice} justify-center`}>
              <input type="radio" name="length" className="h-5 w-5" checked={length === n} onChange={() => setLength(n)} />
              {n}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-lg font-semibold">Difficulty</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {DIFFICULTIES.map(d => (
            <label key={d} className={choice}>
              <input type="radio" name="difficulty" className="h-5 w-5" checked={difficulty === d} onChange={() => setDifficulty(d)} />
              <span>
                <span className="block font-medium">{DIFFICULTY_LABELS[d]}</span>
                <span className="block text-sm text-soft">{DIFFICULTY_HINTS[d]}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {none ? (
          <p id="learn-hint" className="text-sm text-soft">
            Choose at least one category.
          </p>
        ) : null}
        <button
          type="submit"
          disabled={none}
          aria-describedby={none ? 'learn-hint' : undefined}
          className="rounded-xl bg-lit px-5 py-3 font-semibold text-lit-ink hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Start quiz
        </button>
      </div>
    </form>
  )
}

function LearnSummary({
  answers,
  settings,
  onAgain,
  onChange,
}: {
  answers: Answered[]
  settings: LearnSettings
  onAgain: () => void
  onChange: () => void
}) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => headingRef.current?.focus(), [])
  const total = answers.length
  const got = answers.filter(a => a.correct).length
  const chosen =
    settings.categories.length === CATEGORY_IDS.length ? 'All categories' : settings.categories.map(categoryLabel).join(', ')

  return (
    <div className="quiz-fade space-y-4">
      <section className="card space-y-2 px-4 py-6 text-center" aria-labelledby="learn-result">
        <h2 id="learn-result" ref={headingRef} tabIndex={-1} className="text-lg font-semibold outline-none">
          Your score
        </h2>
        <p className="font-serif text-6xl font-semibold">
          {got}/{total}
        </p>
        <p className="text-2xl tracking-widest" aria-hidden="true">
          {answers.map(a => (a.correct ? '✅' : '❌')).join('')}
        </p>
        <p className="text-xl text-soft">{percent(got, total)}%</p>
        <p className="mx-auto max-w-prose text-lg">{performance(got, total)}</p>
        <p className="text-sm text-soft">
          {chosen} · {DIFFICULTY_LABELS[settings.difficulty]}
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-3">
          <button type="button" onClick={onAgain} className="rounded-xl bg-lit px-5 py-3 font-semibold text-lit-ink hover:opacity-90">
            Try again
          </button>
          <button type="button" onClick={onChange} className="rounded-xl border-2 border-line px-5 py-3 font-semibold hover:bg-inset">
            Change settings
          </button>
        </div>
        <p className="text-sm text-soft">Try again asks new random questions with the same settings.</p>
      </section>

      <section className="card p-4 md:p-6" aria-labelledby="learn-recap">
        <h2 id="learn-recap" className="text-lg font-semibold">
          Your answers
        </h2>
        <QuizRecap answers={answers} />
      </section>
    </div>
  )
}

'use client'

import { useEffect, useRef, useState } from 'react'
import type { RosaryStep } from '@/lib/utils/rosary'

/** The Rosary one step at a time, with a bead counter for the Hail Marys. */
export default function RosaryStepper({ steps }: { steps: RosaryStep[] }) {
  const [index, setIndex] = useState(0)
  // Each step keeps its own count, so going back shows the beads already prayed.
  const [counts, setCounts] = useState(() => steps.map(() => 0))
  const heading = useRef<HTMLHeadingElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const moved = useRef(false)

  const step = steps[index]
  const count = counts[index]
  const last = index === steps.length - 1

  // After Previous/Next, move focus to the new step's heading so it is read out.
  useEffect(() => {
    if (moved.current) heading.current?.focus()
  }, [index])

  const go = (to: number) => {
    moved.current = true
    setIndex(to)
  }

  const setCount = (n: number) => {
    setCounts((c) => c.map((v, i) => (i === index ? n : v)))
    // The counter is disabled when the decade is done: keep focus on a live control.
    if (n === step.beads && !last) requestAnimationFrame(() => next.current?.focus())
  }

  return (
    <section className="card p-5 md:p-7" aria-labelledby="step-title">
      <p className="text-sm text-muted">
        Step {index + 1} of {steps.length}
      </p>
      <h2
        id="step-title"
        ref={heading}
        tabIndex={-1}
        className="mt-1 text-2xl md:text-3xl font-semibold text-balance focus:outline-none"
      >
        {step.title}
      </h2>

      {step.mystery && (
        <div className="mt-3">
          <p className="text-sm text-muted">
            {step.mystery.scriptureRef}
            {step.mystery.fruit ? ` · Fruit: ${step.mystery.fruit}` : ''}
          </p>
          <p className="prayer mt-2 text-soft">{step.mystery.meditation}</p>
        </div>
      )}

      <ol className="mt-4 space-y-2">
        {step.prayers.map((p, i) => (
          <li key={`${p.id}-${i}`}>
            <details className="rounded-lg border border-line px-3 py-2">
              <summary className="cursor-pointer font-medium">
                {p.title}
                {p.id === 'hail-mary' && step.beads > 1 ? ` (${step.beads} times)` : ''}
              </summary>
              <p className="prayer mt-2 whitespace-pre-line text-soft">{p.text}</p>
            </details>
          </li>
        ))}
      </ol>

      {step.beads > 0 && (
        <div className="mt-5">
          {step.beadsNote && <p className="text-sm text-soft">{step.beadsNote}</p>}
          <ol className="mt-2 flex flex-wrap gap-2" aria-hidden="true">
            {Array.from({ length: step.beads }, (_, i) => (
              <li
                key={i}
                className={`h-6 w-6 rounded-full border-2 border-fg ${i < count ? 'bg-fg' : ''}`}
              />
            ))}
          </ol>
          <p className="mt-2 text-sm" aria-live="polite">
            {count} of {step.beads} Hail Marys{count === step.beads ? ', done.' : ''}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="min-h-12 rounded-lg bg-accent px-5 py-3 font-medium text-accent-ink disabled:opacity-60"
              disabled={count === step.beads}
              onClick={() => setCount(count + 1)}
            >
              Hail Mary {Math.min(count + 1, step.beads)}
            </button>
            <button
              type="button"
              className="rounded-lg border border-line px-4 py-2 text-sm disabled:opacity-60"
              disabled={count === 0}
              onClick={() => setCount(count - 1)}
            >
              Undo
            </button>
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap justify-between gap-2 border-t border-line pt-4">
        <button
          type="button"
          className="rounded-lg border border-line px-4 py-2 disabled:opacity-60"
          disabled={index === 0}
          onClick={() => go(index - 1)}
        >
          ← Previous
        </button>
        {last ? (
          <button
            type="button"
            className="rounded-lg border border-line px-4 py-2"
            onClick={() => {
              setCounts(steps.map(() => 0))
              go(0)
            }}
          >
            Start again
          </button>
        ) : (
          <button
            ref={next}
            type="button"
            className="rounded-full bg-accent px-5 py-2 font-medium text-accent-ink"
            onClick={() => go(index + 1)}
          >
            Next:{' '}
            {steps[index + 1].mystery ? steps[index + 1].mystery!.title : steps[index + 1].title} →
          </button>
        )}
      </div>
    </section>
  )
}

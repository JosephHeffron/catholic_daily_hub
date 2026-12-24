'use client'

import { useId, type InputHTMLAttributes, type ReactNode } from 'react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  label: string
  value: string
  onValue: (value: string) => void
  hint?: ReactNode
  /** What is wrong with this field, shown under it and read out with it. */
  error?: string
}

/** A labelled text input with its hint and error tied to it for screen readers. */
export default function FormField({ label, value, onValue, hint, error, ...input }: Props) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => onValue(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-note` : undefined}
        className={`mt-1 w-full rounded-xl border-2 bg-surface px-4 py-3 text-base text-fg placeholder:text-muted ${error ? 'border-accent' : 'border-line'}`}
        {...input}
      />
      {error || hint ? (
        <p
          id={`${id}-note`}
          className={`mt-1 text-sm ${error ? 'font-medium text-link' : 'text-soft'}`}
        >
          {error || hint}
        </p>
      ) : null}
    </div>
  )
}

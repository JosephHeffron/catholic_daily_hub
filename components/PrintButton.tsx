'use client'

/** Opens the browser's print dialog. */
export default function PrintButton({ label = 'Print' }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-accent-ink">
      {label}
    </button>
  )
}

'use client'

/** Opens the browser's print dialog. */
export default function PrintButton({ label = 'Print' }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="rounded-full bg-lit px-4 py-1.5 text-sm font-medium text-lit-ink">
      {label}
    </button>
  )
}

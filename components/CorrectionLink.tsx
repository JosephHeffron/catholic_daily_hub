'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

/** In the footer: opens the contribution page with this page's address filled in. */
export default function CorrectionLink() {
  const path = usePathname()
  if (path === '/contribute') return null
  return (
    <p className="mt-12 text-sm text-night-soft">
      Something wrong on this page?{' '}
      <Link
        href={`/contribute?page=${encodeURIComponent(path)}`}
        className="text-night-fg underline underline-offset-4 hover:no-underline"
      >
        Suggest a correction
      </Link>
    </p>
  )
}

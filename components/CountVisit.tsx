'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { countPage } from '@/lib/analytics/client'

/** Counts each page opened (lib/analytics). Shows nothing, and waits until the page has loaded. */
export default function CountVisit() {
  const pathname = usePathname()
  useEffect(() => {
    const wait = setTimeout(() => countPage(pathname), 1000)
    return () => clearTimeout(wait)
  }, [pathname])
  return null
}

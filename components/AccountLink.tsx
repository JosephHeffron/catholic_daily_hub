'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { accountFlag, loadAccount, useAccount } from '@/lib/accounts/client'
import { isActive } from '@/lib/layout/nav'

/**
 * Who is signed in on this browser, and what waits for the owner. A visitor who never signed in
 * makes no request: only the owner's browser asks, once per page load, for the count.
 */
export function useSignedIn() {
  const flag = accountFlag.useValue()
  const { me } = useAccount()
  const owner = flag?.owner === true
  useEffect(() => {
    if (owner) void loadAccount()
  }, [owner])
  return { name: me?.username ?? flag?.name, waiting: me?.waiting ?? 0 }
}

export function Waiting({ count }: { count: number }) {
  if (!count) return null
  return (
    <span className="rounded-full bg-accent px-1.5 text-xs font-semibold leading-5 text-accent-ink">
      {count}
      <span className="sr-only"> waiting for you</span>
    </span>
  )
}

/** The account link at the end of the wide navigation: an icon, and the name where there's room. */
export default function AccountLink({ pathname }: { pathname: string }) {
  const { name, waiting } = useSignedIn()
  return (
    <Link
      href="/account"
      aria-current={isActive(pathname, '/account') ? 'page' : undefined}
      className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-2.5 text-sm font-semibold text-fg hover:bg-inset aria-[current=page]:border-accent"
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5 shrink-0">
        <circle cx="10" cy="7" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M3.8 16.5c.8-3 3.2-4.5 6.2-4.5s5.4 1.5 6.2 4.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <span className="sr-only max-w-28 truncate xl:not-sr-only">{name ?? 'Sign in'}</span>
      <Waiting count={waiting} />
    </Link>
  )
}

'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import AccountLink, { Waiting, useSignedIn } from '@/components/AccountLink'
import ThemeToggle from '@/components/ThemeToggle'
import { NAV, isActive, isGroupActive, type NavGroup, type NavLink } from '@/lib/layout/nav'

// The main navigation: a row of links with two dropdowns on wide screens, and a menu button
// on phones. The current page is marked with aria-current and a burgundy underline. Menus
// open on click or Enter/Space, close with Escape (focus returns to the button), on a click
// outside, and when the page changes.

const linkBase =
  'relative inline-flex items-center gap-1 px-1 py-2 text-[0.9rem] font-medium text-soft transition-colors hover:text-fg aria-[current=page]:text-fg'
const underline =
  "after:absolute after:inset-x-1 after:-bottom-px after:h-[2px] after:rounded-full after:bg-accent after:content-[''] after:scale-x-0 after:transition-transform aria-[current=page]:after:scale-x-100"

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 12 12"
      className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`}
    >
      <path
        d="M2.5 4.5 6 8l3.5-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Dropdown({ group, pathname }: { group: NavGroup; pathname: string }) {
  // The menu remembers the page it was opened on, so it closes itself when the page changes.
  const [openOn, setOpenOn] = useState<string | null>(null)
  const open = openOn === pathname
  const setOpen = (next: boolean | ((o: boolean) => boolean)) =>
    setOpenOn(next === true || (typeof next === 'function' && next(open)) ? pathname : null)
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const wrap = useRef<HTMLLIElement>(null)
  const active = isGroupActive(pathname, group)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpenOn(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenOn(null)
        button.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <li
      ref={wrap}
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false)
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-current={active ? 'page' : undefined}
        onClick={() => setOpen((o) => !o)}
        className={`${linkBase} ${underline}`}
      >
        {group.label}
        <Chevron open={open} />
      </button>
      <div
        id={id}
        hidden={!open}
        className="absolute left-1/2 top-full z-50 mt-2 w-72 -translate-x-1/2 rounded-xl border border-line bg-surface p-2 shadow-lg"
      >
        <ul>
          {group.items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive(pathname, item.href) ? 'page' : undefined}
                className="block rounded-lg px-3 py-2.5 hover:bg-inset aria-[current=page]:bg-inset"
              >
                <span className="block text-sm font-semibold text-fg">{item.label}</span>
                {item.description && (
                  <span className="block text-xs text-muted">{item.description}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </li>
  )
}

function MobileMenu({ pathname }: { pathname: string }) {
  // The menu remembers the page it was opened on, so it closes itself when the page changes.
  const [openOn, setOpenOn] = useState<string | null>(null)
  const open = openOn === pathname
  const setOpen = (next: boolean | ((o: boolean) => boolean)) =>
    setOpenOn(next === true || (typeof next === 'function' && next(open)) ? pathname : null)
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const { name, waiting } = useSignedIn()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenOn(null)
        button.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const item = (l: NavLink) => (
    <li key={l.href}>
      <Link
        href={l.href}
        aria-current={isActive(pathname, l.href) ? 'page' : undefined}
        className="flex items-center justify-between rounded-lg px-3 py-3 text-base font-medium text-fg hover:bg-inset aria-[current=page]:bg-inset aria-[current=page]:text-link"
      >
        {l.label}
        {l.description && (
          <span className="ml-3 text-right text-xs font-normal text-muted">{l.description}</span>
        )}
      </Link>
    </li>
  )

  return (
    <div className="lg:hidden">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-fg"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4">
          {open ? (
            <path
              d="M5 5l10 10M15 5 5 15"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M3 6h14M3 10h14M3 14h14"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          )}
        </svg>
        <span className="max-[374px]:sr-only">Menu</span>
        <Waiting count={waiting} />
      </button>
      <div
        id={id}
        hidden={!open}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-line bg-page px-4 pb-6 pt-2 shadow-lg"
      >
        <ul className="space-y-0.5">
          {NAV.map((entry) =>
            'items' in entry ? (
              <li key={entry.label} className="pt-3">
                <p className="eyebrow px-3 pb-1">{entry.label}</p>
                <ul>{entry.items.map(item)}</ul>
              </li>
            ) : (
              item(entry)
            ),
          )}
          <li className="pt-3">
            <p className="eyebrow px-3 pb-1">Account</p>
            <ul>
              {item({
                href: '/account',
                label: name ?? 'Sign in',
                description: name ? 'Your account' : 'Or create an account',
              })}
            </ul>
          </li>
        </ul>
      </div>
    </div>
  )
}

export default function SiteNav() {
  const pathname = usePathname() ?? '/'
  return (
    <nav aria-label="Main" className="flex items-center gap-2 lg:gap-3">
      <ul className="hidden items-center gap-x-4 xl:gap-x-6 lg:flex">
        {NAV.map((entry) =>
          'items' in entry ? (
            <Dropdown key={entry.label} group={entry} pathname={pathname} />
          ) : (
            <li key={entry.href}>
              <Link
                href={entry.href}
                aria-current={isActive(pathname, entry.href) ? 'page' : undefined}
                className={`${linkBase} ${underline}`}
              >
                {entry.label}
              </Link>
            </li>
          ),
        )}
        <li>
          <AccountLink pathname={pathname} />
        </li>
      </ul>
      <ThemeToggle />
      <MobileMenu pathname={pathname} />
    </nav>
  )
}

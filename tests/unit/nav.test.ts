import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import {
  FOOTER,
  NAV,
  QUICK_LINKS,
  isActive,
  isGroupActive,
  type NavGroup,
  type NavLink,
} from '@/lib/layout/nav'

const links: NavLink[] = [
  ...NAV.flatMap((e) => ('items' in e ? e.items : [e])),
  ...FOOTER.flatMap((g) => g.items),
  ...QUICK_LINKS,
]

describe('site navigation', () => {
  it('links only to pages that exist', () => {
    for (const { href } of links) {
      const dir = join(process.cwd(), 'app', href)
      expect(existsSync(join(dir, 'page.tsx')) || existsSync(join(dir, 'route.ts')), href).toBe(
        true,
      )
    }
  })

  it('has the eight top-level entries of the brief, in order', () => {
    expect(NAV.map((e) => e.label)).toEqual([
      'Today',
      'Bible',
      'Prayer',
      'Learn',
      'Quizzes',
      'Calendar',
      'Saints',
      'Find a Parish',
    ])
  })

  it('puts nine different pages on Today’s first screen', () => {
    expect(new Set(QUICK_LINKS.map((l) => l.href)).size).toBe(9)
    expect(QUICK_LINKS.map((l) => l.href)).not.toContain('/')
  })

  it('marks a section active on its sub-pages, and Today only on the home page', () => {
    expect(isActive('/', '/')).toBe(true)
    expect(isActive('/bible', '/')).toBe(false)
    expect(isActive('/bible/genesis/1', '/bible')).toBe(true)
    expect(isActive('/bibles', '/bible')).toBe(false)
    expect(isActive('/calendar/2026/12', '/calendar')).toBe(true)
  })

  it('marks one top-level entry on every page', () => {
    const groups = NAV.filter((e): e is NavGroup => 'items' in e)
    const marked = (path: string) =>
      NAV.filter((e) => ('items' in e ? isGroupActive(path, e) : isActive(path, e.href))).map(
        (e) => e.label,
      )
    // In the Prayer menu, but under Find a Parish.
    expect(marked('/parishes/times')).toEqual(['Find a Parish'])
    expect(marked('/parishes/times/ohio')).toEqual(['Find a Parish'])
    expect(marked('/rosary/joyful')).toEqual(['Prayer'])
    for (const { href } of groups.flatMap((g) => g.items))
      expect(marked(href), href).toHaveLength(1)
  })
})

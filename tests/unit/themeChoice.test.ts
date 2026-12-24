import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyChoice,
  nextChoice,
  parseChoice,
  savedChoice,
  THEME_KEY,
  THEME_SCRIPT,
} from '@/lib/layout/themeChoice'

const root = document.documentElement
const bars = () =>
  [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((m) => m.content)

describe('light or dark, chosen in the header', () => {
  beforeEach(() => {
    localStorage.clear()
    root.removeAttribute('data-theme')
    document.head.innerHTML = '<meta name="theme-color" content="device">'
  })
  afterEach(() => vi.restoreAllMocks())

  it('keeps only light and dark', () => {
    expect(['light', 'dark', 'Dark', '', '"dark"', null].map(parseChoice)).toEqual([
      'light',
      'dark',
      null,
      null,
      null,
      null,
    ])
  })

  it('switches to the other one, and follows the device again when that is what it uses', () => {
    expect(nextChoice('light', 'light')).toBe('dark')
    expect(nextChoice('dark', 'light')).toBeNull()
    expect(nextChoice('dark', 'dark')).toBe('light')
    expect(nextChoice('light', 'dark')).toBeNull()
  })

  it('the inline script applies a saved choice, and only a real one', () => {
    const run = (saved?: string) => {
      root.removeAttribute('data-theme')
      if (saved === undefined) localStorage.removeItem(THEME_KEY)
      else localStorage.setItem(THEME_KEY, saved)
      new Function(THEME_SCRIPT)()
      return root.getAttribute('data-theme')
    }
    expect([run('dark'), run('light'), run(), run('"><script>')]).toEqual([
      'dark',
      'light',
      null,
      null,
    ])
    expect(THEME_SCRIPT).not.toMatch(/<\/?script/i)
  })

  it('reads the saved choice', () => {
    expect(savedChoice()).toBeNull()
    localStorage.setItem(THEME_KEY, 'dark')
    expect(savedChoice()).toBe('dark')
  })

  it('does nothing when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => new Function(THEME_SCRIPT)()).not.toThrow()
    expect(savedChoice()).toBeNull()
    expect(root.hasAttribute('data-theme')).toBe(false)
  })

  it('sets the page and the browser’s bar, once, and gives them back to the device', () => {
    root.style.setProperty('--page', ' #010203')
    applyChoice('dark')
    applyChoice('dark')
    expect(root.getAttribute('data-theme')).toBe('dark')
    expect(bars()).toEqual(['#010203', 'device'])
    applyChoice(null)
    expect(root.hasAttribute('data-theme')).toBe(false)
    expect(bars()).toEqual(['device'])
    root.style.removeProperty('--page')
  })
})

import { describe, it, expect } from 'vitest'
import { LITURGICAL, NEUTRALS, contrast, themeCss, type Scheme } from '@/lib/theme'

const AA = 4.5
const schemes: Scheme[] = ['light', 'dark']

describe('theme colours (WCAG AA)', () => {
  it('computes contrast like WCAG', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
  })

  for (const scheme of schemes) {
    const n = NEUTRALS[scheme]
    const backgrounds = { page: n.page, surface: n.surface, inset: n.inset }

    it(`${scheme}: body, secondary and caption text on every background`, () => {
      for (const text of ['fg', 'soft', 'muted'] as const) {
        for (const [bg, hex] of Object.entries(backgrounds)) {
          expect(contrast(n[text], hex), `${text} on ${bg}`).toBeGreaterThanOrEqual(AA)
        }
      }
    })

    it(`${scheme}: the accent as text, and text on the accent`, () => {
      for (const [bg, hex] of Object.entries(backgrounds)) {
        expect(contrast(n.accent, hex), `accent on ${bg}`).toBeGreaterThanOrEqual(AA)
      }
      expect(contrast(n.onAccent, n.accent), 'onAccent on accent').toBeGreaterThanOrEqual(AA)
    })

    it(`${scheme}: text on the dark sections`, () => {
      for (const text of ['nightFg', 'nightSoft', 'nightGold'] as const) {
        expect(contrast(n[text], n.night), `${text} on night`).toBeGreaterThanOrEqual(AA)
      }
    })

    for (const [color, lit] of Object.entries(LITURGICAL[scheme])) {
      it(`${scheme} ${color}: text on the band, and the colour as link text`, () => {
        expect(contrast(lit.ink, lit.band), 'ink on band').toBeGreaterThanOrEqual(AA)
        for (const [bg, hex] of Object.entries(backgrounds)) {
          expect(contrast(lit.text, hex), `link on ${bg}`).toBeGreaterThanOrEqual(AA)
        }
      })
    }
  }

  it('writes variables for both schemes and every liturgical colour', () => {
    const css = themeCss()
    expect(css).toMatch(/^:root\{--page:#f8f6f0;/)
    // Dark follows the device unless light was chosen, and applies on any device when chosen.
    const device = '@media (prefers-color-scheme: dark){:root:not([data-theme="light"])'
    const chosen = ':root[data-theme="dark"]'
    expect(css).toContain(`${device}{--page:#111419;`)
    expect(css).toContain(`}${chosen}{--page:#111419;`)
    expect(css.match(/color-scheme:(light|dark)\}/g)).toEqual([
      'color-scheme:light}',
      'color-scheme:dark}',
      'color-scheme:dark}',
    ])
    // Each colour, on <html> and inside the page, in all three.
    for (const color of Object.keys(LITURGICAL.light))
      for (const root of ['}:root', ':root:not([data-theme="light"])', chosen]) {
        const lit = `[data-lit="${color}"]`
        expect(css).toContain(`${root}${lit},${root.replace('}', '')} ${lit}{--lit-band:`)
      }
    expect(css).toContain('--night-fg:#f5f1e8;')
    expect(css).not.toMatch(/[<>]/) // safe to inline in a <style> tag
  })
})

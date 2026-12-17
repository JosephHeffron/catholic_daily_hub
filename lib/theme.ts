import type { LiturgicalDay } from './types'

// The site's colours, light and dark, as CSS variables. Tailwind names them (page, surface,
// fg, muted, link, lit …, see tailwind.config.ts), and themeCss() writes the variables.
// tests/unit/theme.test.ts checks every text/background pair against WCAG AA (4.5:1).

export type Scheme = 'light' | 'dark'
export type LitColor = LiturgicalDay['color']

type Neutrals = {
  /** Page background. */
  page: string
  /** Card background. */
  surface: string
  /** Inset areas inside a card (chips, inputs, notices). */
  inset: string
  /** Borders and dividers (not text, so no contrast rule). */
  line: string
  /** Body text. */
  fg: string
  /** Secondary text. */
  soft: string
  /** Captions, dates, hints. */
  muted: string
}

export const NEUTRALS: Record<Scheme, Neutrals> = {
  light: { page: '#f7f5f0', surface: '#ffffff', inset: '#f1ede4', line: '#ddd6c8', fg: '#1c1917', soft: '#3f3a35', muted: '#5f5850' },
  dark: { page: '#0c0a09', surface: '#1a1715', inset: '#26221f', line: '#3a3430', fg: '#f5f3ef', soft: '#dcd6cd', muted: '#aaa298' },
}

type Lit = {
  /** The colour band (header, hero), with `ink` text on it. */
  band: string
  ink: string
  /** The colour as text: links and accents on the page and on cards. */
  text: string
}

/**
 * The liturgical colours. White is shown as gold, as on vestments, since a white band would
 * vanish on a light page. Black (All Souls, funerals) is a dark grey band.
 */
export const LITURGICAL: Record<Scheme, Record<LitColor, Lit>> = {
  light: {
    violet: { band: '#5b21b6', ink: '#ffffff', text: '#5b21b6' },
    rose: { band: '#be185d', ink: '#ffffff', text: '#a3134f' },
    white: { band: '#e9dcb0', ink: '#1c1917', text: '#7a5c00' },
    red: { band: '#b91c1c', ink: '#ffffff', text: '#a51818' },
    green: { band: '#166534', ink: '#ffffff', text: '#15652f' },
    black: { band: '#292524', ink: '#ffffff', text: '#3f3a35' },
  },
  dark: {
    violet: { band: '#4c1d95', ink: '#ffffff', text: '#c4b5fd' },
    rose: { band: '#9d174d', ink: '#ffffff', text: '#f9a8d4' },
    white: { band: '#d9c88f', ink: '#1c1917', text: '#e8d9a6' },
    red: { band: '#991b1b', ink: '#ffffff', text: '#fca5a5' },
    green: { band: '#14532d', ink: '#ffffff', text: '#86efac' },
    black: { band: '#000000', ink: '#ffffff', text: '#d6d3d1' },
  },
}

/** Theme colour for the browser UI (manifest, mobile address bar). */
export const THEME_COLOR: Record<Scheme, string> = { light: NEUTRALS.light.page, dark: NEUTRALS.dark.page }

/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio between two #rrggbb colours (1–21). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const vars = (n: Neutrals) =>
  Object.entries(n)
    .map(([k, v]) => `--${k}:${v};`)
    .join('')

const litVars = (l: Lit) => `--lit-band:${l.band};--lit-ink:${l.ink};--lit-text:${l.text};`

function schemeCss(scheme: Scheme): string {
  const lit = LITURGICAL[scheme]
  return [
    // Green (Ordinary Time) is the default until a page sets data-lit.
    `:root{${vars(NEUTRALS[scheme])}${litVars(lit.green)}}`,
    ...Object.entries(lit).map(([color, l]) => `[data-lit="${color}"]{${litVars(l)}}`),
  ].join('')
}

/** The CSS variables for both schemes; dark follows the visitor's system setting. */
export function themeCss(): string {
  return `${schemeCss('light')}@media (prefers-color-scheme: dark){${schemeCss('dark')}}`
}

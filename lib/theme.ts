import type { LiturgicalDay } from './types'

// The site's colours, light and dark, as CSS variables: ivory and parchment, charcoal text,
// a burgundy accent and antique gold, with dark editorial sections. Tailwind names them (page,
// surface, fg, muted, accent, night, lit …, see tailwind.config.ts), and themeCss() writes the variables.
// tests/unit/theme.test.ts checks every text/background pair against WCAG AA (4.5:1).

export type Scheme = 'light' | 'dark'
export type LitColor = LiturgicalDay['color']

type Neutrals = {
  /** Page background (ivory). */
  page: string
  /** Card background. */
  surface: string
  /** Inset areas inside a card (parchment: chips, inputs, notices). */
  inset: string
  /** Borders and dividers (not text, so no contrast rule). */
  line: string
  /** Body text (charcoal). */
  fg: string
  /** Secondary text. */
  soft: string
  /** Captions, dates, hints (warm gray, darkened where needed for AA). */
  muted: string
  /** The brand accent (burgundy): links, buttons, the active page. Text-safe on every background. */
  accent: string
  /** Text on an `accent` background. */
  onAccent: string
  /** Antique gold, for rules and ornaments only: never body text on the light backgrounds. */
  gold: string
  /** Dark editorial sections (the hero, the quiz band, the footer), the same in both schemes. */
  night: string
  /** Text on `night`. */
  nightFg: string
  /** Secondary text on `night`. */
  nightSoft: string
  /** Gold text on `night` (eyebrows, accents). */
  nightGold: string
}

export const NEUTRALS: Record<Scheme, Neutrals> = {
  light: {
    page: '#f8f6f0',
    surface: '#fffdf9',
    inset: '#efeae0',
    line: '#e5e0d7',
    fg: '#222222',
    soft: '#45413c',
    muted: '#66625c',
    accent: '#702c3b',
    onAccent: '#ffffff',
    gold: '#b49a62',
    night: '#191e27',
    nightFg: '#f5f1e8',
    nightSoft: '#cbc5ba',
    nightGold: '#cdb47c',
  },
  dark: {
    page: '#111419',
    surface: '#191e27',
    inset: '#232934',
    line: '#323a48',
    fg: '#f3efe6',
    soft: '#d7d1c5',
    muted: '#aaa499',
    accent: '#e6a9b6',
    onAccent: '#191e27',
    gold: '#c8ae74',
    night: '#0b0e13',
    nightFg: '#f5f1e8',
    nightSoft: '#cbc5ba',
    nightGold: '#cdb47c',
  },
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
export const THEME_COLOR: Record<Scheme, string> = {
  light: NEUTRALS.light.page,
  dark: NEUTRALS.dark.page,
}

/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio between two #rrggbb colours (1–21). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** `nightFg` → `--night-fg`. */
const cssName = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

const vars = (n: Neutrals) =>
  Object.entries(n)
    .map(([k, v]) => `--${cssName(k)}:${v};`)
    .join('')

const litVars = (l: Lit) => `--lit-band:${l.band};--lit-ink:${l.ink};--lit-text:${l.text};`

function schemeCss(scheme: Scheme, root = ':root'): string {
  const lit = LITURGICAL[scheme]
  return [
    // Green (Ordinary Time) is the default until a page sets data-lit.
    `${root}{${vars(NEUTRALS[scheme])}${litVars(lit.green)}color-scheme:${scheme}}`,
    ...Object.entries(lit).map(
      ([color, l]) => `${root}[data-lit="${color}"],${root} [data-lit="${color}"]{${litVars(l)}}`,
    ),
  ].join('')
}

/**
 * The CSS variables for both schemes. Dark follows the visitor's system setting, unless they chose
 * with the button in the header (data-theme on <html>, lib/layout/themeChoice.ts).
 */
export function themeCss(): string {
  return [
    schemeCss('light'),
    `@media (prefers-color-scheme: dark){${schemeCss('dark', ':root:not([data-theme="light"])')}}`,
    schemeCss('dark', ':root[data-theme="dark"]'),
  ].join('')
}

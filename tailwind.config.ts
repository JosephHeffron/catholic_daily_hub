import type { Config } from 'tailwindcss'

// Colours are CSS variables from lib/theme.ts (light and dark, plus the liturgical colour
// of the day), so every class works in both schemes without a `dark:` variant. `dark:` is only
// for showing something else in the dark, as the header's sun and moon do. It follows the same
// rule as themeCss(): the visitor's choice, else the device.
const v = (name: string) => `var(--${name})`

const config: Config = {
  darkMode: [
    'variant',
    [
      '@media (prefers-color-scheme: dark) { &:not([data-theme="light"] *) }',
      '&:is([data-theme="dark"] *)',
    ],
  ],
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        page: v('page'),
        surface: v('surface'),
        inset: v('inset'),
        line: v('line'),
        fg: v('fg'),
        soft: v('soft'),
        muted: v('muted'),
        // Links and buttons use the burgundy accent; the liturgical colour is `lit`.
        link: v('accent'),
        accent: { DEFAULT: v('accent'), ink: v('on-accent') },
        gold: v('gold'),
        night: {
          DEFAULT: v('night'),
          fg: v('night-fg'),
          soft: v('night-soft'),
          gold: v('night-gold'),
        },
        lit: { DEFAULT: v('lit-band'), ink: v('lit-ink'), text: v('lit-text') },
      },
      fontFamily: {
        serif: ['var(--font-serif)', 'Georgia', 'Cambria', '"Times New Roman"', 'serif'],
        sans: [
          'var(--font-sans)',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          '"Segoe UI"',
          'sans-serif',
        ],
      },
      borderRadius: {
        '2xl': '1rem',
      },
      maxWidth: {
        prose: '68ch',
      },
    },
  },
  plugins: [],
}
export default config

import type { Config } from 'tailwindcss'

// Colours are CSS variables from lib/theme.ts (light and dark, plus the liturgical colour
// of the day), so every class works in both schemes without a `dark:` variant.
const v = (name: string) => `var(--${name})`

const config: Config = {
  darkMode: 'media',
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

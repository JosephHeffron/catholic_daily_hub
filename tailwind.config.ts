import type { Config } from 'tailwindcss'

// Colours are CSS variables from lib/theme.ts (light and dark, plus the liturgical colour
// of the day), so every class works in both schemes without a `dark:` variant.
const v = (name: string) => `var(--${name})`

const config: Config = {
  darkMode: 'media',
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
  ],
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
        link: v('lit-text'),
        lit: { DEFAULT: v('lit-band'), ink: v('lit-ink') },
      },
      fontFamily: {
        serif: ['var(--font-serif)', 'Georgia', 'Cambria', '"Times New Roman"', 'serif'],
      },
      borderRadius: {
        '2xl': '1rem'
      }
    }
  },
  plugins: []
}
export default config

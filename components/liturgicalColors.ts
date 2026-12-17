import type { LiturgicalDay } from '@/lib/types'

/** Tailwind classes for each liturgical colour's swatch. */
export const COLOR_SWATCH: Record<LiturgicalDay['color'], string> = {
  green: 'bg-green-600',
  white: 'bg-white',
  red: 'bg-red-600',
  violet: 'bg-violet-600',
  rose: 'bg-pink-400',
  black: 'bg-black border border-neutral-600',
}

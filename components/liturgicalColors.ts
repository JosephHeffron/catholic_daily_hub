import type { LiturgicalDay } from '@/lib/types'

// Labels for the liturgical day. The colours themselves are CSS variables (lib/theme.ts):
// put data-lit={color} on an element and use bg-lit / text-lit-ink / text-link inside it.

export const RANK_LABEL: Record<LiturgicalDay['rank'], string> = {
  solemnity: 'Solemnity',
  feast: 'Feast',
  memorial: 'Memorial',
  'optional memorial': 'Optional memorial',
  commemoration: 'Commemoration',
  sunday: 'Sunday',
  feria: 'Weekday',
  triduum: 'Paschal Triduum',
}

/** White vestments are often gold, which is how the band shows it. */
export const COLOR_LABEL: Record<LiturgicalDay['color'], string> = {
  green: 'Green',
  white: 'White',
  red: 'Red',
  violet: 'Violet',
  rose: 'Rose',
  black: 'Black',
}

import { STATES } from '@/lib/parishes/timesTable'

// What the visit counter tells apart. Pure. A page is counted under its section, never its full
// address, so the counts stay few and show nothing a visitor looked up.

/** Where a visit came from, worked out in the browser: only one of these is ever sent. */
export const SOURCES = {
  direct: 'Typed in, bookmarked or unknown',
  app: 'The installed app',
  google: 'Google',
  search: 'Another search engine',
  social: 'Facebook and other social sites',
  site: 'A link on another site',
} as const
export type Source = keyof typeof SOURCES
export const SCREENS = { phone: 'Phone', large: 'Tablet or computer' } as const
export type Screen = keyof typeof SCREENS

/** Each section's first word in the address, and its name for the owner. */
const SECTIONS: Record<string, string> = {
  '': 'Today',
  about: 'About',
  account: 'Account',
  bible: 'The Bible',
  bulletin: 'Bulletin insert',
  calendar: 'Calendar',
  confession: 'Confession',
  contribute: 'Send in times',
  embed: 'For parishes',
  install: 'Add to your home screen',
  latin: 'Latin',
  learn: 'Learn by topic',
  parishes: 'Find a Parish',
  plans: 'Advent and Lent plans',
  privacy: 'Privacy',
  questions: 'Questions',
  quiz: 'Daily Quiz',
  rosary: 'The Rosary',
  saints: 'Saints',
  sunday: 'Sunday with the family',
  terms: 'Terms',
  widgets: 'Widgets',
}
const TIMES = 'parishes/times'

/** The name to count a page under, or null for one that isn't counted (the owner's, or not ours). */
export function pageId(path: string): string | null {
  const [first = '', second, third] = path.split('/').slice(1)
  if (!Object.hasOwn(SECTIONS, first)) return null
  if (first === 'parishes' && second === 'times') {
    if (!third) return TIMES
    return STATES.some((s) => s.slug === third) ? `${TIMES}/${third}` : null
  }
  return first || 'today'
}

export function pageName(id: string): string {
  if (id === TIMES) return 'Mass times: choose a state'
  const state = STATES.find((s) => id === `${TIMES}/${s.slug}`)
  return state ? `Mass times: ${state.name}` : (SECTIONS[id === 'today' ? '' : id] ?? id)
}

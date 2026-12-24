// The site's main navigation (components/SiteNav.tsx) and footer links. Pure, so it can be
// unit-tested. Every href is an existing route; nothing here is a placeholder.

export type NavLink = { href: string; label: string; description?: string }
export type NavGroup = { label: string; items: NavLink[] }
export type NavEntry = NavLink | NavGroup

export const NAV: NavEntry[] = [
  { href: '/', label: 'Today' },
  { href: '/bible', label: 'Bible' },
  {
    label: 'Prayer',
    items: [
      { href: '/rosary', label: 'The Rosary', description: 'Today’s mysteries, bead by bead' },
      {
        href: '/confession',
        label: 'Confession',
        description: 'Examination of conscience and the rite',
      },
      {
        href: '/plans',
        label: 'Advent & Lent plans',
        description: 'A passage and a prayer each day',
      },
      {
        href: '/sunday',
        label: 'Sunday with the family',
        description: 'Prepare for Mass together',
      },
      {
        href: '/parishes/times',
        label: 'Mass & confession times',
        description: 'Cincinnati and nearby, day by day',
      },
    ],
  },
  {
    label: 'Learn',
    items: [
      { href: '/learn', label: 'Learn by topic', description: 'Choose a subject and a difficulty' },
      { href: '/latin', label: 'Latin', description: 'Prayers, hymns and the Mass' },
      { href: '/questions', label: 'Questions', description: 'Ask, reply, or share a post' },
    ],
  },
  { href: '/quiz', label: 'Quizzes' },
  { href: '/calendar', label: 'Calendar' },
  { href: '/saints', label: 'Saints' },
  { href: '/parishes', label: 'Find a Parish' },
]

/** The grid at the top of Today: the main pages, one tap from the first screen. */
export const QUICK_LINKS: NavLink[] = [
  { href: '/bible', label: 'Bible' },
  { href: '/rosary', label: 'Rosary' },
  { href: '/quiz', label: 'Daily Quiz' },
  { href: '/calendar', label: 'Calendar' },
  { href: '/saints', label: 'Saints' },
  { href: '/confession', label: 'Confession' },
  { href: '/parishes', label: 'Find a Parish' },
  { href: '/latin', label: 'Latin' },
  { href: '/plans', label: 'Advent & Lent' },
]

/** The footer's columns. */
export const FOOTER: NavGroup[] = [
  {
    label: 'Pray',
    items: [
      { href: '/', label: 'Today' },
      { href: '/rosary', label: 'The Rosary' },
      { href: '/confession', label: 'Confession' },
      { href: '/plans', label: 'Advent & Lent plans' },
      { href: '/sunday', label: 'Sunday with the family' },
    ],
  },
  {
    label: 'Learn',
    items: [
      { href: '/bible', label: 'The Bible' },
      { href: '/quiz', label: 'Daily Quiz' },
      { href: '/learn', label: 'Learn by topic' },
      { href: '/questions', label: 'Questions' },
      { href: '/latin', label: 'Latin' },
      { href: '/saints', label: 'Saints and feasts' },
      { href: '/calendar', label: 'Calendar' },
    ],
  },
  {
    label: 'Tools',
    items: [
      { href: '/parishes', label: 'Find a Parish' },
      { href: '/parishes/times', label: 'Mass & confession times' },
      { href: '/widgets', label: 'Widgets' },
      { href: '/install', label: 'Add to your home screen' },
      { href: '/embed', label: 'For parishes' },
      { href: '/bulletin', label: 'Bulletin insert' },
      { href: '/account', label: 'Your account' },
      { href: '/contribute', label: 'Send in times or corrections' },
    ],
  },
  {
    label: 'About',
    items: [
      { href: '/about', label: 'About' },
      { href: '/privacy', label: 'Privacy' },
      { href: '/terms', label: 'Terms' },
    ],
  },
]

/** Whether `href` is the page at `pathname` or one of its sub-pages ("/" only matches itself). */
export function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(`${href}/`)
}

/**
 * Whether a dropdown holds the current page. Not when a top-level link does too (the Mass
 * times are in the Prayer menu but under Find a Parish), so only one entry is underlined.
 */
export function isGroupActive(pathname: string, group: NavGroup): boolean {
  const own = NAV.some((e) => !('items' in e) && isActive(pathname, e.href))
  return !own && group.items.some((i) => isActive(pathname, i.href))
}

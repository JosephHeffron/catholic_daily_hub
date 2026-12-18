import Link from 'next/link'

const LINKS = [
  { href: '/', label: 'Today' },
  { href: '/quiz', label: 'Quiz' },
  { href: '/learn', label: 'Learn' },
  { href: '/calendar', label: 'Calendar' },
  { href: '/bible', label: 'Bible' },
  { href: '/rosary', label: 'Rosary' },
  { href: '/latin', label: 'Latin' },
  { href: '/parishes', label: 'Find a Parish' },
  { href: '/widgets', label: 'Widgets' },
]

export default function SiteNav() {
  return (
    <nav aria-label="Main" className="mt-3">
      <ul className="flex flex-wrap gap-4 text-sm">
        {LINKS.map(l => (
          <li key={l.href}>
            <Link href={l.href} className="text-link underline-offset-4 hover:underline">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

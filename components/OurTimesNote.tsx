import { formatDate } from '@/components/parishText'
import type { ParishDetails } from '@/lib/parishes/types'
import { isStale } from '@/lib/parishes/timesTable'

/**
 * Where the times we read by hand come from, and when: under a church in the parish finder and on
 * the My Parish card. `today` is YYYY-MM-DD on the visitor's clock.
 */
export default function OurTimesNote({ data, today }: { data: ParishDetails; today: string }) {
  const { ours, sources } = data
  if (!ours) return null
  const link = (text: string, href: string) => (
    <a className="underline hover:no-underline" href={href} target="_blank" rel="noreferrer">
      {text}
    </a>
  )
  const checked = formatDate(ours.checked)
  return (
    <div className="space-y-2 text-xs text-muted">
      {ours.note && <p className="text-sm text-fg">{ours.note}</p>}
      <p>
        {ours.sentIn
          ? `Sent in by a visitor on ${checked}, from `
          : `Read by hand on ${checked}, from `}
        {link(ours.directory ? `the ${ours.directory}` : 'the parish’s website', sources[0])}
        {ours.directory && ', not the parish’s website, so they may be out of date'}
        {sources[1] && <> ({link('confession times', sources[1])})</>}.{' '}
        {isStale(ours.checked, today) && (
          <strong>That is more than six months ago, so these times may be out of date. </strong>
        )}
        Confirm with the parish before you go.
      </p>
    </div>
  )
}

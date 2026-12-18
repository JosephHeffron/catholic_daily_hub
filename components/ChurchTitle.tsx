import type { Parish } from '@/lib/parishes/types'

/** A small "Cathedral" / "Basilica" badge after a church's name. */
export default function ChurchTitle({ title }: { title: Parish['title'] }) {
  if (!title) return null
  return (
    <span className="ml-2 inline-block rounded border border-line bg-inset px-1.5 py-0.5 align-middle text-xs font-medium text-soft">
      {title}
    </span>
  )
}

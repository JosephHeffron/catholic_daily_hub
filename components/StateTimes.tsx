'use client'

import TimesTable from '@/components/TimesTable'
import { useNearby } from '@/components/useNearby'
import { diocesesOf, type StateSlug, type TimesChurch } from '@/lib/parishes/timesTable'

/** A state's table; “Near me” also looks at the dioceses across its borders. */
export default function StateTimes({
  state,
  churches,
}: {
  state: StateSlug
  churches: TimesChurch[]
}) {
  const nearby = useNearby(diocesesOf(state).map((d) => d.slug))
  return <TimesTable state={state} churches={churches} nearby={nearby} />
}

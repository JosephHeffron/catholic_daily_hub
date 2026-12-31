// Writes data/times/<diocese>.json from an entries file and the places place.ts found.
//
//   node --import ./scripts/times/register.mjs scripts/times/build.ts <entries.ts> <folder>
//   node scripts/times/areas.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { format, resolveConfig } from 'prettier'
import { churchesOf } from '@/lib/parishes/timesData'
import { DIOCESES, type TimesChurch } from '@/lib/parishes/timesTable'
import type { Entries } from './entries'

const [file, folder] = process.argv.slice(2)
if (!file || !folder) throw new Error('Usage: build.ts <entries.ts> <folder>')
const { diocese, churches } = ((await import(pathToFileURL(file).href)) as { default: Entries })
  .default
const places = JSON.parse(readFileSync(`${folder}/places.json`, 'utf8')) as Record<
  string,
  Pick<TimesChurch, 'lat' | 'lon' | 'osm'>
>

const missing = churches.filter((c) => !places[c.id])
if (missing.length) throw new Error(`No place for ${missing.map((c) => c.id).join(', ')}`)

const neither = churches.filter((c) => !c.masses?.length && !c.noTimes)
if (neither.length)
  throw new Error(`No times, and no reason why: ${neither.map((c) => c.id).join(', ')}`)

// A town another state in the tables also has is written with its state ("Salem, WV").
const state = (c: { address: string }) => /, ([A-Z]{2}) \d{5}$/.exec(c.address)?.[1]
const others = (
  await Promise.all(DIOCESES.filter((d) => d.slug !== diocese).map((d) => churchesOf(d.slug)))
).flat()
const shared = churches.filter((c) =>
  others.some((o) => o.town.replace(/, [A-Z]{2}$/, '') === c.town && state(o) !== state(c)),
)
if (shared.length)
  throw new Error(`Write the state too: ${[...new Set(shared.map((c) => c.town))].join('; ')}`)

/** In the order the file is read by people: the church, where it is, then its times. */
const list = churches.map(({ id, name, town, region, address, ...rest }): TimesChurch => {
  const { lat, lon, osm } = places[id]
  return { id, name, town, region, address, lat, lon, ...(osm && { osm }), ...rest }
})

const out = `data/times/${diocese}.json`
const options = { ...(await resolveConfig(out)), filepath: out }
writeFileSync(out, await format(JSON.stringify(list, null, 2), options))

const count = (is: (c: TimesChurch) => unknown) => list.filter(is).length
const why = (['blocked', 'unclear', 'nosite'] as const).map(
  (w) => `${count((c) => c.noTimes === w)} ${w}`,
)
console.log(
  `${out}: ${list.length} churches, ${count((c) => c.masses?.length)} with Mass times, ` +
    `${count((c) => c.confessions?.length)} with confession times, ${why.join(', ')}`,
)
for (const r of DIOCESES.find((d) => d.slug === diocese)!.regions) {
  const here = list.filter((c) => c.region === r)
  console.log(
    `  ${r}: ${here.length}, ${here.filter((c) => c.masses?.length).length} with Mass times`,
  )
}

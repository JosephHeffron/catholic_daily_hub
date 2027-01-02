import type { Confession, Mass } from '@/lib/parishes/schema'
import type { DioceseSlug, Region, TimesChurch } from '@/lib/parishes/timesTable'

// The short form a diocese's churches are written down in while their websites are read by hand.
// scripts/times/build.ts turns it into data/times/<diocese>.json. An entries file looks like this:
//
//   import { diocese } from '@/scripts/times/entries'
//   const { add, none, done } = diocese('toledo', '2026-12-30')
//   add('Toledo', 'St. Mary', 'Sandusky', '429 Central Ave, Sandusky, OH 44870',
//     'https://stmary.example/', '/mass-times', 'Sun 8 10:30; Mon,Wed 6p; Sat 4:30p', 'Sat 3p-4p')
//   none('Toledo', 'St. John', 'Defiance', '510 Jackson Ave, Defiance, OH 43512',
//     'https://stjohn.example/', 'blocked')
//   export default done
//
// Times: the days, then each time; a bare number is AM and `p` is PM ("12:05p", "12a" never
// happens). `~es` gives the language and `{first Friday}` a note, for the days before the next `;`.
// A confession's language goes in its note: `{in Spanish}`.

const DAY = {
  Sun: 'Sunday',
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
} as const
const ORDER = Object.values(DAY)

const LANGUAGE: Record<string, string> = {
  de: 'German',
  eb: 'English and Spanish',
  es: 'Spanish',
  fr: 'French',
  hr: 'Croatian',
  ht: 'Haitian Creole',
  hu: 'Hungarian',
  it: 'Italian',
  ko: 'Korean',
  la: 'Latin',
  lt: 'Lithuanian',
  pl: 'Polish',
  pt: 'Portuguese',
  sl: 'Slovenian',
  sw: 'Swahili',
  tl: 'Filipino',
  vi: 'Vietnamese',
}

/** "6:30p" → "18:30" */
function clock(text: string): string {
  const [, hour, minute = '00', pm] = /^(\d{1,2})(?::([0-5]\d))?(p)?$/.exec(text) ?? []
  const h = Number(hour) + (pm && hour !== '12' ? 12 : 0)
  if (!hour || Number(hour) > 12 || Number(hour) < 1) throw new Error(`Not a time: ${text}`)
  if (hour === '12' && !pm) throw new Error(`Noon is 12p: ${text}`)
  return `${String(h).padStart(2, '0')}:${minute}`
}

type Slot = { day: Mass['day']; from: string; to?: string; language?: string; note?: string }

function slots(text: string): Slot[] {
  const found: Slot[] = []
  // A `;` inside a note doesn't end the part.
  for (const part of text.split(/;(?![^{]*\})/).filter((p) => p.trim())) {
    const note = /\{(.*)\}/.exec(part)?.[1]
    const code = /~(\w\w)/.exec(part)?.[1]
    if (code && !LANGUAGE[code]) throw new Error(`Unknown language: ${code}`)
    const [days, ...times] = part
      .replace(/\{.*\}|~\w\w/g, '')
      .trim()
      .split(/\s+/)
    if (!times.length) throw new Error(`No time in: ${part}`)
    for (const short of days.split(',')) {
      const day = DAY[short as keyof typeof DAY]
      if (!day) throw new Error(`Not a day: ${short}`)
      for (const time of times) {
        const [from, to] = time.split('-').map(clock)
        const slot: Slot = { day, from }
        if (to) slot.to = to
        if (code) slot.language = LANGUAGE[code]
        if (note) slot.note = note
        found.push(slot)
      }
    }
  }
  return found.sort(
    (a, b) => ORDER.indexOf(a.day) - ORDER.indexOf(b.day) || a.from.localeCompare(b.from),
  )
}

export const masses = (text: string): Mass[] =>
  slots(text).map(({ day, from, language, note }) => ({
    day,
    time: from,
    vigil: day === 'Saturday' && from >= '12:00',
    ...(language && { language }),
    ...(note && { note }),
  }))

export const confessions = (text: string): Confession[] =>
  slots(text).map(({ day, from, to, language, note }) => {
    // A saved confession time has no language of its own: the note says it.
    if (language)
      throw new Error(`Write a confession’s language as {in ${language}}: ${day} ${from}`)
    return { day, start: from, ...(to && { end: to }), ...(note && { note }) }
  })

const slug = (text: string) =>
  text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f'’.,()]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** The church's id: its name and town, or the name alone when it ends with the town. */
export const idFor = (name: string, town: string) =>
  slug(name.toLowerCase().endsWith(town.toLowerCase()) ? name : `${name} ${town}`)

/** A church as written down, before it has a place on the map (scripts/times/place.ts). */
export type Entry = Omit<TimesChurch, 'lat' | 'lon' | 'osm'>
export type Entries = { diocese: DioceseSlug; churches: Entry[] }
type Extra = Pick<TimesChurch, 'confessionSource' | 'confessionNote' | 'note' | 'directory'>

/** `checked` is the day the websites were read, YYYY-MM-DD. */
export function diocese(name: DioceseSlug, checked: string) {
  const churches: Entry[] = []
  return {
    /** `source` may be a path on `website`; so may `confessionSource`. */
    add(
      region: Region,
      church: string,
      town: string,
      address: string,
      website: string,
      source: string,
      mass: string,
      confession = '',
      extra: Extra = {},
    ) {
      const { confessionSource } = extra
      churches.push({
        id: idFor(church, town),
        name: church,
        town,
        region,
        address,
        website,
        source: new URL(source, website).href,
        checked,
        masses: masses(mass),
        confessions: confessions(confession),
        ...extra,
        ...(confessionSource && { confessionSource: new URL(confessionSource, website).href }),
      })
    },
    /** A church without times, and why. */
    none(
      region: Region,
      church: string,
      town: string,
      address: string,
      website: string,
      noTimes: NonNullable<TimesChurch['noTimes']>,
    ) {
      const id = idFor(church, town)
      churches.push({ id, name: church, town, region, address, website, noTimes })
    },
    done: { diocese: name, churches } satisfies Entries,
  }
}

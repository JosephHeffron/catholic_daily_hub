import { DAYS } from '@/lib/parishes/days'
import type { Confession, Mass } from '@/lib/parishes/schema'
import type { Day, Region } from '@/lib/parishes/timesTable'

// Unit 124: what a member may send in from /contribute. Pure and safe in client components, so the
// form and the server (app/api/account/contributions) check the same rules.

export const MAX = {
  name: 80,
  town: 60,
  address: 150,
  link: 500,
  /** A Mass's language or note: as long as cleanSchedule keeps (lib/parishes/schema.ts). */
  detail: 120,
  words: 1000,
  masses: 40,
  confessions: 25,
} as const

/** One time in the form. `detail` is the language, a note or both. */
export type MassLine = { day: Day; time: string; detail: string }
export type ConfessionLine = { day: Day; start: string; end: string; detail: string }
export type NewChurch = {
  name: string
  town: string
  region: Region
  address: string
  website: string
}
export type TimesBody = {
  kind: 'times'
  /** The listed church's id, or null with `details` for one that isn't listed. */
  church: string | null
  details?: NewChurch
  /** The page the times were read from. */
  source: string
  masses: MassLine[]
  confessions: ConfessionLine[]
  comment: string
}
export type CorrectionBody = { kind: 'correction'; page: string; wrong: string; right: string }
export type Contribution = TimesBody | CorrectionBody

export type SentStatus = 'waiting' | 'approved' | 'declined'
/** What a member sees of what they sent. */
export type SentItem = { id: string; title: string; at: string; status: SentStatus }

type Lines = { masses: MassLine[]; confessions: ConfessionLine[] }
/** What the owner sees of something that waits. */
export type Waiting = {
  id: string
  title: string
  at: string
  /** The member's username. */
  by: string
  body: Contribution
  /** For times: what the table shows for that church now. Null for one it doesn't list. */
  now?: (Lines & { website: string }) | null
}
/** Times that were sent in and that the table shows. */
export type Published = { id: string; name: string; town: string; checked: string }

/** Control characters, and those that make text run backwards or hide in it. */
const HIDDEN =
  /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g
export const oneLine = (s: string) => s.replace(HIDDEN, ' ').replace(/\s+/g, ' ').trim()
export const plainText = (s: string) =>
  s
    .replace(/\r\n?/g, '\n')
    .replace(HIDDEN, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

/** A web address as it should be stored, or null if it isn't one. "https://" may be left out. */
export function webLink(text: string): string | null {
  const t = text.trim()
  if (!t || /\s/.test(t) || t.length > MAX.link) return null
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`)
    const ok =
      /^https?:$/.test(url.protocol) &&
      /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z][a-z0-9-]+$/.test(url.hostname) &&
      !url.username &&
      !url.password &&
      !url.port
    return ok && url.href.length <= MAX.link ? url.href : null
  } catch {
    return null
  }
}

export const hostOf = (link: string) => new URL(link).hostname.replace(/^www\./, '')

/** Directories whose times may not be reused: ours come from the parishes themselves. */
const DIRECTORIES =
  /(^|\.)(masstimes\.org|discovermass\.com|(the)?catholicdirectory\.com|catholicmasstimes?\.(org|com)|gcatholic\.(org|com)|horariosmisas\.com)$/

/** A page of this site as "/saints", from that or its whole address; null if it isn't ours. */
export function pagePath(text: string, hosts: readonly string[]): string | null {
  const t = text.trim()
  if (!t || /\s/.test(t)) return null
  try {
    const url = new URL(
      /^https?:/i.test(t) ? t : `/${t.replace(/^\/+/, '')}`,
      'https://here.invalid',
    )
    if (![...hosts, 'here.invalid'].includes(url.host)) return null
    // One slash only: "//other.example" as a link would leave the site.
    const path = url.pathname.replace(/^\/+/, '/') + url.hash
    return path.length <= 300 ? path : null
  } catch {
    return null
  }
}

const order = (d: Day) => DAYS.indexOf(d)
const joined = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(', ')

/** The table's times as lines of the form, by day and time. */
export function linesOf(church: { masses?: Mass[]; confessions?: Confession[] }): Lines {
  return sortLines({
    masses: (church.masses ?? []).map((m) => ({
      day: m.day,
      time: m.time,
      detail: joined(m.language, m.note),
    })),
    confessions: (church.confessions ?? []).map((c) => ({
      day: c.day,
      start: c.start,
      end: c.end ?? '',
      detail: c.note ?? '',
    })),
  })
}

export const massKey = (m: MassLine) => `${m.day} ${m.time} ${m.detail}`
export const confessionKey = (c: ConfessionLine) => `${c.day} ${c.start} ${c.end} ${c.detail}`

export function sortLines({ masses, confessions }: Lines): Lines {
  return {
    masses: [...masses].sort((a, b) => order(a.day) - order(b.day) || a.time.localeCompare(b.time)),
    confessions: [...confessions].sort(
      (a, b) => order(a.day) - order(b.day) || a.start.localeCompare(b.start),
    ),
  }
}

export function sameLines(a: Lines, b: Lines): boolean {
  const keys = (l: Lines) =>
    JSON.stringify([l.masses.map(massKey).sort(), l.confessions.map(confessionKey).sort()])
  return keys(a) === keys(b)
}

/** The lines as the table keeps them. A Saturday Mass from 3:00 PM is the Sunday vigil. */
export const toTimes = (lines: Lines): { masses: Mass[]; confessions: Confession[] } => ({
  masses: lines.masses.map(({ day, time, detail }) => ({
    day,
    time,
    vigil: day === 'Saturday' && time >= '15:00',
    ...(detail ? { note: detail } : {}),
  })),
  confessions: lines.confessions.map(({ day, start, end, detail }) => ({
    day,
    start,
    ...(end ? { end } : {}),
    ...(detail ? { note: detail } : {}),
  })),
})

/** Tidies what was typed: spaces, web addresses and the order of the times. */
export function tidy(sent: Contribution, hosts: readonly string[]): Contribution {
  if (sent.kind === 'correction')
    return {
      kind: 'correction',
      page: pagePath(sent.page, hosts) ?? '',
      wrong: plainText(sent.wrong),
      right: plainText(sent.right),
    }
  const { details } = sent
  const unique = <T>(list: T[], key: (x: T) => string) => [
    ...new Map(list.map((x) => [key(x), x])).values(),
  ]
  const lines = sortLines({
    masses: unique(
      sent.masses.map((m) => ({ ...m, detail: oneLine(m.detail) })),
      massKey,
    ),
    confessions: unique(
      sent.confessions.map((c) => ({ ...c, detail: oneLine(c.detail) })),
      confessionKey,
    ),
  })
  return {
    kind: 'times',
    church: sent.church,
    ...(sent.church === null && details
      ? {
          details: {
            name: oneLine(details.name),
            town: oneLine(details.town),
            region: details.region,
            address: oneLine(details.address),
            website: webLink(details.website) ?? '',
          },
        }
      : {}),
    source: webLink(sent.source) ?? '',
    ...lines,
    comment: plainText(sent.comment),
  }
}

export type Wrong = { message: string; field?: string }

/**
 * What is wrong with something tidied, in words for the visitor, or null. `now` is what the table
 * shows for the church.
 */
export function contributionProblem(sent: Contribution, now: Lines | null): Wrong | null {
  const no = (field: string, message: string): Wrong => ({ field, message })
  if (sent.kind === 'correction') {
    if (!sent.page)
      return no('page', 'Paste the address of the page on this site, such as /rosary.')
    return sent.wrong ? null : no('wrong', 'Say what is wrong on the page.')
  }
  if (sent.church === null) {
    const d = sent.details
    if (!d?.name) return no('name', 'Enter the church’s name.')
    if (!d.town) return no('town', 'Enter the town or neighborhood.')
    if (!/\d{5}/.test(d.address) || !d.address.includes(','))
      return no('address', 'Enter the full address, with the city, state and ZIP code.')
    if (!d.website) return no('website', 'Enter the parish’s website, such as www.stmary.org.')
    if (DIRECTORIES.test(hostOf(d.website)))
      return no('website', 'That is a directory. Please give the parish’s own website.')
  }
  if (!sent.masses.length && !sent.confessions.length)
    return no('masses', 'Add at least one Mass or confession time.')
  if (sent.masses.some((m) => !m.time))
    return no('masses', 'Fill in the time on every line, or remove the line.')
  if (sent.confessions.some((c) => !c.start))
    return no('confessions', 'Fill in when each confession time starts, or remove the line.')
  if (sent.confessions.some((c) => c.end && c.end <= c.start))
    return no('confessions', 'A confession time ends before it starts. Check AM and PM.')
  if (now && sameLines(now, sent))
    return no('masses', 'These are the times we already show. Change what is different.')
  if (!sent.source)
    return no('source', 'Paste the address of the page or bulletin you read the times on.')
  if (DIRECTORIES.test(hostOf(sent.source)))
    return no(
      'source',
      'We can’t use times from that directory. Please link to the parish’s own website or bulletin.',
    )
  return null
}

import type { Page } from './extract'
import { DAYS, cleanSchedule, hasTimes, type ModelSchedule, type ParishSchedule } from './schema'

// The no-AI fallback: reads Mass and confession times from page text with plain patterns.
// Used when there is no API key, the hourly cap is reached, or Claude could not read the
// page. It is deliberately conservative: a time counts only with a day and a section that
// says what it is for (Mass, confession, holy days), and its results are never "high"
// confidence, so the page always asks visitors to confirm them.

type Day = (typeof DAYS)[number]
type Section = 'mass' | 'confession' | 'holyday' | 'adoration' | 'skip'

const DAY_TOKEN =
  /\b(sun(?:day)?s?|mon(?:day)?s?|tue(?:s(?:day)?)?s?|wed(?:nesday)?s?|thu(?:r(?:s(?:day)?)?)?s?|fri(?:day)?s?|sat(?:urday)?s?|weekdays)\b\.?/gi

function dayOf(token: string): Day | 'weekdays' {
  const t = token.toLowerCase()
  if (t.startsWith('weekday')) return 'weekdays'
  if (t.startsWith('sun')) return 'Sunday'
  if (t.startsWith('mon')) return 'Monday'
  if (t.startsWith('tue')) return 'Tuesday'
  if (t.startsWith('wed')) return 'Wednesday'
  if (t.startsWith('thu')) return 'Thursday'
  if (t.startsWith('fri')) return 'Friday'
  return 'Saturday'
}

const WEEKDAYS: Day[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']

/** Days from `a` to `b` inclusive, in week order ("Monday–Friday"). */
function spread(a: Day, b: Day): Day[] {
  const i = DAYS.indexOf(a)
  const j = DAYS.indexOf(b)
  return i <= j ? DAYS.slice(i, j + 1) : [...DAYS.slice(i), ...DAYS.slice(0, j + 1)]
}

type DayGroup = { start: number; end: number; days: Day[] }

/** Groups of days on a line, with their positions: "Mon–Fri", "Saturday & Sunday", "Weekdays". */
export function findDayGroups(line: string): DayGroup[] {
  const tokens = [...line.matchAll(DAY_TOKEN)].map((m) => ({
    start: m.index!,
    end: m.index! + m[0].length,
    day: dayOf(m[1]),
  }))
  const groups: DayGroup[] = []
  for (let k = 0; k < tokens.length; k++) {
    const tok = tokens[k]
    const days: Day[] = tok.day === 'weekdays' ? [...WEEKDAYS] : [tok.day]
    let end = tok.end
    // Join the following day tokens that are part of the same group.
    while (k + 1 < tokens.length) {
      const next = tokens[k + 1]
      const between = line.slice(end, next.start)
      if (
        /^\s*(-|–|—|to|thru|through)\s*$/i.test(between) &&
        tok.day !== 'weekdays' &&
        next.day !== 'weekdays'
      ) {
        days.push(...spread(days[days.length - 1], next.day))
      } else if (/^\s*(,|&|and|\/|\+)?\s*$/i.test(between)) {
        days.push(...(next.day === 'weekdays' ? WEEKDAYS : [next.day]))
      } else break
      end = next.end
      k++
    }
    groups.push({ start: tok.start, end, days: [...new Set(days)] })
  }
  return groups
}

type TimeToken = { start: number; end: number; time: string; endTime?: string }

const MERIDIEM = String.raw`(a\.?\s?m\.?|p\.?\s?m\.?)`
const CLOCK = String.raw`(\d{1,2})(?::(\d{2}))?`
const RANGE = new RegExp(
  String.raw`\b${CLOCK}\s*${MERIDIEM}?\s*(?:-|–|—|to|until)\s*${CLOCK}\s*${MERIDIEM}(?![a-z])`,
  'gi',
)
const SINGLE = new RegExp(
  String.raw`\b(?:(\d{1,2}):(\d{2})\s*${MERIDIEM}?|(\d{1,2})\s*${MERIDIEM})(?![a-z])|\b(noon|midnight)\b`,
  'gi',
)

/** 12-hour clock to "HH:MM"; null when out of range. */
export function to24(hour: number, minute: number, meridiem: string): string | null {
  if (hour < 1 || hour > 12 || minute > 59) return null
  const pm = /^p/i.test(meridiem)
  const h = (hour % 12) + (pm ? 12 : 0)
  return `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

/**
 * Times on a line, in order. A time without AM/PM borrows the next one's ("8:00 & 10:30 AM",
 * "3:30–4:30 PM"); a time that never gets one is dropped rather than guessed.
 */
export function findTimes(line: string): TimeToken[] {
  const out: TimeToken[] = []
  const taken: [number, number][] = []
  for (const m of line.matchAll(RANGE)) {
    const endMer = m[6]
    const start = to24(Number(m[1]), Number(m[2] ?? 0), m[3] ?? endMer)
    const end = to24(Number(m[4]), Number(m[5] ?? 0), endMer)
    if (!start || !end) continue
    // "11:30–12:30 PM": the start is in the morning when it would otherwise come after the end.
    const fixedStart = !m[3] && start > end ? to24(Number(m[1]), Number(m[2] ?? 0), 'am')! : start
    out.push({ start: m.index!, end: m.index! + m[0].length, time: fixedStart, endTime: end })
    taken.push([m.index!, m.index! + m[0].length])
  }
  const pending: { start: number; end: number; hour: number; minute: number }[] = []
  for (const m of line.matchAll(SINGLE)) {
    const at = m.index!
    if (taken.some(([a, b]) => at >= a && at < b)) continue
    const span = { start: at, end: at + m[0].length }
    if (m[6]) {
      pending.length = 0 // a bare time before "noon" has no AM/PM to borrow: drop it
      out.push({ ...span, time: m[6].toLowerCase() === 'noon' ? '12:00' : '00:00' })
      continue
    }
    const hour = Number(m[1] ?? m[4])
    const minute = Number(m[2] ?? 0)
    const mer = m[3] ?? m[5]
    if (!mer) {
      pending.push({ ...span, hour, minute })
      continue
    }
    for (const p of pending.splice(0)) {
      const t = to24(p.hour, p.minute, mer)
      if (t) out.push({ start: p.start, end: p.end, time: t })
    }
    const t = to24(hour, minute, mer)
    if (t) out.push({ ...span, time: t })
  }
  return out.sort((a, b) => a.start - b.start)
}

const MONTH_DATE =
  /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(st|nd|rd|th)?\b/i
const NUMERIC_DATE = /\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/
const ONE_OFF =
  /\b(christmas|easter|ash wednesday|holy (thursday|saturday)|good friday|new year|thanksgiving|palm sunday|triduum|memorial day|labor day|funeral|wedding)\b/i
const SKIP =
  /\b(office|rosary|novena|stations|bingo|meeting|class(es)?|choir|rehearsal|practice|youth|school|religious education|ccd|bulletin|deadline|livestream|live stream|food pantry|thrift)\b/i

/** What a line is about, from its own words; null when it doesn't say. */
function sectionOf(line: string): Section | null {
  if (/\b(confessions?|reconciliation|penance)\b/i.test(line)) return 'confession'
  if (/\bholy\s*days?\b/i.test(line)) return 'holyday'
  if (/\badoration\b/i.test(line)) return 'adoration'
  if (SKIP.test(line)) return 'skip'
  if (/\b(mass(es)?|misa|liturg(y|ies)|weekend|daily|vigil|eucharist)\b/i.test(line)) return 'mass'
  return null
}

const LANGUAGES: [RegExp, string][] = [
  [/espa[nñ]ol|spanish|misa/i, 'Spanish'],
  [/\blatin\b|extraordinary form|tridentine|\btlm\b/i, 'Latin'],
  [/vietnamese|ti[eế]ng vi[eệ]t/i, 'Vietnamese'],
  [/polish|polski/i, 'Polish'],
  [/portugu[eê]s[e]?/i, 'Portuguese'],
  [/korean/i, 'Korean'],
  [/tagalog|filipino/i, 'Tagalog'],
  [/french|fran[cç]ais/i, 'French'],
  [/italian|italiano/i, 'Italian'],
  [/chinese|mandarin|cantonese/i, 'Chinese'],
  [/creole|krey[oò]l/i, 'Haitian Creole'],
  [/\basl\b|sign language/i, 'ASL'],
]

function languageIn(text: string): string | null {
  for (const [re, name] of LANGUAGES) if (re.test(text)) return name
  return null
}

/** Reads a schedule from page text; null when it finds no times it can place. */
export function ruleExtract(pages: Page[]): ParishSchedule | null {
  const raw: ModelSchedule = {
    masses: [],
    confessions: [],
    confessionNote: null,
    holyDayMasses: [],
    holyDayNote: null,
    adoration: null,
    officeHours: null,
    confidence: 'low',
  }

  for (const page of pages) {
    let section: Section | null = null
    let sectionText = ''
    let carry: DayGroup[] = []
    for (const rawLine of page.text.split('\n')) {
      const line = rawLine.trim()
      if (!line) continue
      const times = findTimes(line)
      const groups = findDayGroups(line)
      const own = sectionOf(line)

      if (times.length === 0) {
        // A heading or a day label (table layouts put the times on the next lines).
        if (own) {
          section = own
          sectionText = line
          carry = groups
        } else if (groups.length) {
          carry = groups
        } else if (line.length < 40) {
          section = null
          carry = []
        }
        if (section === 'confession' && /appointment/i.test(line))
          raw.confessionNote = 'Also by appointment'
        continue
      }

      if (MONTH_DATE.test(line) || NUMERIC_DATE.test(line) || ONE_OFF.test(line)) continue
      const kind = own ?? section
      if (!kind || kind === 'skip') continue

      if (kind === 'adoration') {
        raw.adoration ??= line
        continue
      }
      if (kind === 'holyday') {
        for (const t of times) raw.holyDayMasses.push({ time: t.time, note: null })
        continue
      }

      const dayGroups = groups.length ? groups : carry
      if (!dayGroups.length) continue
      if (kind === 'confession' && /appointment/i.test(line))
        raw.confessionNote = 'Also by appointment'

      times.forEach((t, i) => {
        // The day group just before the time, or the line's first group when the days come after.
        const group =
          [...dayGroups].reverse().find((g) => g.end <= t.start && groups.length) ?? dayGroups[0]
        if (kind === 'confession') {
          for (const day of group.days)
            raw.confessions.push({ day, start: t.time, end: t.endTime ?? null, note: null })
          return
        }
        const next = times[i + 1]?.start ?? line.length
        const after = line.slice(t.end, next)
        const groupText = line.slice(group.start, t.start)
        const vigilWords =
          /vigil|anticipat/i.test(`${groupText} ${sectionText}`) || /vigil|anticipat/i.test(line)
        const weekendContext = /weekend|sunday/i.test(`${sectionText} ${line}`)
        for (const day of group.days) {
          const vigil = day === 'Saturday' && t.time >= '14:00' && (vigilWords || weekendContext)
          raw.masses.push({ day, time: t.time, vigil, language: languageIn(after), note: null })
        }
      })
    }
  }

  const schedule = cleanSchedule(raw)
  if (!hasTimes(schedule)) return null
  const weekend = schedule.masses.filter((m) => m.day === 'Sunday' || m.vigil).length
  return { ...schedule, confidence: weekend >= 2 ? 'medium' : 'low' }
}

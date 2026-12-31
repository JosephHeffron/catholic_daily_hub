import type { TimesChurch } from '@/lib/parishes/timesTable'

// Whether a saved time still stands on the page it was read from.

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&ndash;': '-',
  '&mdash;': '-',
  '&#8211;': '-',
  '&#8212;': '-',
  '&#58;': ':',
}

/** Everything a page says on one line, with buttons and menus: some sites keep their times there. */
export const plainText = (html: string) =>
  html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#?\w+;/g, (entity) => ENTITIES[entity] ?? ' ')
    .replace(/[–—]/g, '-')
    .replace(/[\s\u200b]+/g, ' ')
    // Typed or split oddly, as "5:OO" and "8:3 0".
    .replace(/(\d:)OO/g, '$100')
    .replace(/(\d: ?[0-5]) (?=\d\b)/g, '$1')
    .replace(/(\d:) (?=\d\d\b)/g, '$1')

/** Whether `text` gives this time of day ("17:00") the way people write it: "5:00", "5pm", "5-6". */
export function gives(text: string, time: string): boolean {
  const [h, minute] = time.split(':')
  const hour = Number(h) % 12 || 12
  if (time === '12:00' && /(^|[^a-z])(noon|midday|mediodía)\b/i.test(text)) return true
  if (new RegExp(`(^|\\D)0?${hour}[:.]${minute}(?!\\d)`).test(text)) return true
  if (minute !== '00') return new RegExp(`(^|\\D)0?${hour}${minute} ?[ap]\\.?m`, 'i').test(text)
  const half = Number(h) >= 12 ? 'p' : 'a'
  // "5 pm", or the start of a pair such as "5 & 7 pm" and "5-6 pm".
  return new RegExp(
    `(^|[^\\d:.])0?${hour} ?(${half}\\.?m|${half}\\b|[-,&/]|and\\b|to\\b)`,
    'i',
  ).test(text)
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))

/** Confession "30 minutes before Mass": the page gives no time of its own, so Mass stands for it. */
function beforeMass(text: string, { masses = [] }: TimesChurch, day: string, time: string) {
  if (!/(minutes?|mins?\.?|hour) (before|prior to)\b/i.test(text)) return false
  return masses.some((m) => {
    const ahead = minutes(m.time) - minutes(time)
    return m.day === day && ahead >= 0 && ahead <= 60
  })
}

/** A church's times that its Mass page and its confession page no longer give, as "Tue 18:00". */
export function missingTimes(church: TimesChurch, mass: string, confession: string): string[] {
  const { masses = [], confessions = [] } = church
  const gone = [
    ...masses.filter((m) => !gives(mass, m.time)).map((m) => `${m.day.slice(0, 3)} ${m.time}`),
    ...confessions.flatMap(({ day, start, end }) =>
      [start, end]
        .filter(
          (t): t is string =>
            !!t && !gives(confession, t) && !beforeMass(confession, church, day, t),
        )
        .map((t) => `confession ${day.slice(0, 3)} ${t}`),
    ),
  ]
  return [...new Set(gone)]
}

// Cards a visitor can hide on the day pages (Unit 18). The choice is kept in
// localStorage.hiddenCards and applied as <html data-hide="news quote …"> by a tiny inline
// script in the layout before the page paints, so hidden cards never flash. The order of
// the cards stays fixed. The core of the day (date, readings, saint, prayer, rosary) can't
// be hidden.

export const HIDDEN_KEY = 'hiddenCards'

export const HIDEABLE_CARDS = [
  { id: 'my-parish', label: 'My Parish' },
  { id: 'art', label: 'Sacred Art' },
  { id: 'news', label: 'Latest Catholic News' },
  { id: 'angelus', label: 'The Angelus' },
  { id: 'reminders', label: 'Reminders' },
  { id: 'plan', label: 'Seasonal plan (Advent, Lent)' },
  { id: 'hours', label: 'Liturgy of the Hours' },
  { id: 'history', label: 'On This Day in Church History' },
  { id: 'quote', label: 'Quote of the Day' },
  { id: 'catechism', label: 'Daily Catechism Insight' },
  { id: 'novenas', label: 'Novenas' },
] as const

export type CardId = (typeof HIDEABLE_CARDS)[number]['id']

const IDS = new Set<string>(HIDEABLE_CARDS.map((c) => c.id))

/** The stored list, keeping only known card ids (in the order above, without repeats). */
export function parseHidden(raw: string | null): CardId[] {
  if (!raw) return []
  try {
    const list: unknown = JSON.parse(raw)
    if (!Array.isArray(list)) return []
    const wanted = new Set(list.filter((id): id is string => typeof id === 'string' && IDS.has(id)))
    return HIDEABLE_CARDS.map((c) => c.id).filter((id) => wanted.has(id))
  } catch {
    return []
  }
}

/** One rule per card: `html[data-hide~="news"] [data-card="news"]{display:none}`. */
export function hideCss(): string {
  return HIDEABLE_CARDS.map(
    (c) => `html[data-hide~="${c.id}"] [data-card="${c.id}"]{display:none}`,
  ).join('')
}

/**
 * Runs in <head> before the body paints. It sets only data-hide on <html>, from known ids,
 * and does nothing if storage is unavailable.
 */
export const HIDE_SCRIPT = `try{var k=${JSON.stringify(HIDEABLE_CARDS.map((c) => c.id))},h=JSON.parse(localStorage.getItem(${JSON.stringify(HIDDEN_KEY)})||"[]");if(Array.isArray(h)){h=h.filter(function(i){return k.indexOf(i)>=0});if(h.length)document.documentElement.setAttribute("data-hide",h.join(" "))}}catch(e){}`

import type { MassReadings, ReadingRef } from '../types'

// Reads the *citations* from a USCCB daily readings page. The reading texts are
// copyrighted and are never extracted: the parser only looks at the section headings
// (<h3 class="name">) and the citation links under them (<p class="address">).

/** e.g. https://bible.usccb.org/bible/readings/121726.cfm */
export function usccbReadingsUrl(base: string, date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  const yy = String(date.getFullYear() % 100).padStart(2, '0')
  return `${base.replace(/\/+$/, '')}/bible/readings/${mm}${dd}${yy}.cfm`
}

/** The bot check USCCB sometimes serves (with a 403) instead of the page. */
export function isChallengePage(html: string): boolean {
  return /<title>\s*Checking connection\s*<\/title>/i.test(html)
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  rsquo: '’',
  lsquo: '‘',
}

function text(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === '#') {
        const code =
          e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
        return Number.isFinite(code) ? String.fromCodePoint(code) : m
      }
      return ENTITIES[e.toLowerCase()] ?? m
    })
    .replace(/\s+/g, ' ')
    .trim()
}

function kindOf(label: string): ReadingRef['kind'] | null {
  // "At the Mass - Reading I", "At the Procession with Palms - Gospel"
  const l = label
    .replace(/^.*\s[-–—]\s/, '')
    .trim()
    .toLowerCase()
  if (/^reading (1|i)$/.test(l)) return 'first'
  if (/^reading (2|ii)$/.test(l)) return 'second'
  if (/^(reading\b|epistle)/.test(l)) return 'reading'
  if (/psalm/.test(l)) return 'psalm'
  if (/^(alleluia|verse before the gospel|gospel acclamation)/.test(l)) return 'alleluia'
  if (/^gospel/.test(l)) return 'gospel'
  return null // e.g. a sequence, which has no citation
}

export type ParsedReadings = Pick<MassReadings, 'title' | 'lectionary' | 'refs' | 'alternatives'>

/**
 * Parse a readings page. Returns null when the page is not a readings page at all
 * (a bot check, an error page, a redesign), so the caller can fall back to the link.
 */
export function parseReadingsPage(
  html: string,
  base = 'https://bible.usccb.org',
): ParsedReadings | null {
  if (isChallengePage(html)) return null
  const head =
    /<h1 class="title-page">[\s\S]*?<h2>([\s\S]*?)<\/h2>(?:\s*<p>\s*Lectionary:\s*([^<]*)<\/p>)?/.exec(
      html,
    )
  if (!head) return null

  const refs: ReadingRef[] = []
  const section = /<h3 class="name">([\s\S]*?)<\/h3>\s*<p class="address">([\s\S]*?)<\/p>/g
  for (let m; (m = section.exec(html));) {
    const label = text(m[1])
    const ref = text(m[2])
    // A citation always has a chapter number; the Alleluia's empty link leaves only markup debris.
    if (!/\d/.test(ref)) continue
    if (/^or$/i.test(label)) {
      const prev = refs[refs.length - 1]
      if (prev) refs.push({ kind: prev.kind, label: prev.label, ref, alternative: true })
      continue
    }
    const kind = kindOf(label)
    if (kind) refs.push({ kind, label, ref })
  }

  // Other readings for the day (the Masses of Christmas, a memorial's proper readings).
  const alternatives: { title: string; link: string }[] = []
  const item = /<a href="([^"]*\/bible\/readings\/[^"]+\.cfm)" class="item"[^>]*>([\s\S]*?)<\/a>/g
  for (let m; (m = item.exec(html));) {
    const link = new URL(m[1], base).toString()
    if (!alternatives.some((a) => a.link === link)) alternatives.push({ title: text(m[2]), link })
  }

  return {
    title: text(head[1]) || undefined,
    lectionary: head[2] ? text(head[2]) : undefined,
    refs,
    alternatives,
  }
}

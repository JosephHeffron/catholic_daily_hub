import { parse, type HTMLElement } from 'node-html-parser'

// Turns a parish web page into plain text for the extractor, and finds the links worth
// following (schedule pages, bulletin, RSS feed). Only text is kept; nothing here is shown
// to visitors, who see only the extracted times and links.

export const MAX_TEXT = 30_000

const DROP = 'script, style, noscript, svg, template, iframe, form, select, button, link, meta'

export function parseHtml(html: string): HTMLElement {
  return parse(html, {
    comment: false,
    blockTextElements: { script: false, style: false, noscript: false, pre: true },
  })
}

/** Page text with one block per line, whitespace collapsed, at most `max` characters. */
export function htmlToText(html: string, max = MAX_TEXT): string {
  const root = parseHtml(html)
  for (const el of root.querySelectorAll(DROP)) el.remove()
  const body = root.querySelector('body') ?? root
  const lines = body.structuredText
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  const out: string[] = []
  let size = 0
  for (const line of lines) {
    if (out[out.length - 1] === line) continue
    if (size + line.length + 1 > max) break
    out.push(line)
    size += line.length + 1
  }
  return out.join('\n')
}

const sameSite = (a: URL, b: URL) =>
  a.hostname.replace(/^www\./, '') === b.hostname.replace(/^www\./, '')

function resolve(href: string | undefined, base: URL): URL | null {
  if (!href || /^(mailto|tel|javascript|data):/i.test(href.trim())) return null
  try {
    const url = new URL(href.trim(), base)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    url.hash = ''
    return url
  } catch {
    return null
  }
}

const SCHEDULE_WORDS = [
  [/mass\s*(times|schedule)|liturgy\s*schedule|worship\s*times/i, 6],
  [/confession|reconciliation|penance/i, 4],
  [/schedule|times|hours/i, 2],
  [/sacrament|mass|liturg|worship/i, 1],
] as const

/** The path as people read it; as written when its percent signs aren't valid escapes. */
function decodePath(path: string): string {
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}

function scheduleScore(text: string, path: string): number {
  const hay = `${text} ${decodePath(path).replace(/[-_/]/g, ' ')}`
  let score = 0
  for (const [re, weight] of SCHEDULE_WORDS) if (re.test(hay)) score += weight
  return score
}

/** Up to `limit` same-site links that look like Mass or confession schedule pages, best first. */
export function findScheduleLinks(html: string, pageUrl: string, limit = 2): string[] {
  const base = new URL(pageUrl)
  const root = parseHtml(html)
  const scored = new Map<string, number>()
  for (const a of root.querySelectorAll('a[href]')) {
    const url = resolve(a.getAttribute('href'), base)
    if (!url || !sameSite(url, base) || /\.(pdf|jpe?g|png|gif|docx?|zip)$/i.test(url.pathname))
      continue
    const key = url.toString()
    if (key === base.toString() || url.pathname === '/') continue
    const score = scheduleScore(a.text.trim().slice(0, 80), url.pathname)
    if (score >= 2) scored.set(key, Math.max(score, scored.get(key) ?? 0))
  }
  return [...scored.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([url]) => url)
}

/** The parish bulletin, if the page links to one (often a PDF on a bulletin publisher's site). */
export function findBulletinLink(html: string, pageUrl: string): string | undefined {
  const base = new URL(pageUrl)
  for (const a of parseHtml(html).querySelectorAll('a[href]')) {
    const url = resolve(a.getAttribute('href'), base)
    if (url && url.protocol === 'https:' && /bulletin/i.test(`${a.text} ${url.pathname}`))
      return url.toString()
  }
  return undefined
}

/** The site's RSS feed: an advertised one on the same site, or WordPress's default `/feed/`. */
export function findFeedLink(html: string, pageUrl: string): string | undefined {
  const base = new URL(pageUrl)
  const root = parseHtml(html)
  for (const link of root.querySelectorAll('link[rel~="alternate"]')) {
    if (!/rss\+xml/i.test(link.getAttribute('type') ?? '')) continue
    const href = link.getAttribute('href')
    const url = resolve(href, base)
    // Skip WordPress's comments feed.
    if (url && sameSite(url, base) && !/comments/i.test(url.pathname)) return url.toString()
  }
  if (/wp-content|wp-includes/.test(html)) return new URL('/feed/', base).toString()
  return undefined
}

import { LITURGICAL, NEUTRALS, type LitColor, type Scheme } from '@/lib/theme'
import type { LiturgicalDay } from '@/lib/types'

// The parish embed (/embed/today): a small, self-contained HTML page that a parish can put on
// its own website in an <iframe>. No script, no fonts, no images: one inline style block, so
// the route's CSP can forbid everything else. Only our own words, names, citations and links:
// never reading text, and no saint biography (the Wikipedia excerpt would need its credit).

export const EMBED_TILES = ['day', 'saint', 'gospel', 'question', 'quiz'] as const
export type EmbedTile = (typeof EMBED_TILES)[number]
export type EmbedTheme = Scheme | 'auto'

export type EmbedData = {
  /** e.g. "Friday, December 18, 2026" */
  dateLabel: string
  liturgical: Pick<LiturgicalDay, 'season' | 'color' | 'celebrations'>
  /** The saint's (or the day's) name, if there is one. */
  saint?: string
  /** The Gospel citation, e.g. "Matthew 1:18-25", and the readings page at USCCB. */
  gospel?: string
  readingsLink: string
  /** Our Gospel question for the day. */
  question: string
  /** The site's absolute URL, without a trailing slash. */
  base: string
}

export type EmbedOptions = { tiles: EmbedTile[]; theme: EmbedTheme }

/** Reads ?tiles= and ?theme=, keeping only known values; anything else gives the defaults. */
export function parseEmbedOptions(params: URLSearchParams): EmbedOptions {
  const asked = (params.get('tiles') ?? '')
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter((t): t is EmbedTile => (EMBED_TILES as readonly string[]).includes(t))
  // Keep our order, whatever order they were asked in, and drop repeats.
  const tiles = asked.length ? EMBED_TILES.filter((t) => asked.includes(t)) : [...EMBED_TILES]
  const t = params.get('theme')
  const theme: EmbedTheme = t === 'light' || t === 'dark' ? t : 'auto'
  return { tiles, theme }
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function schemeVars(scheme: Scheme, color: LitColor): string {
  const n = NEUTRALS[scheme]
  const l = LITURGICAL[scheme][color]
  return `--page:${n.surface};--fg:${n.fg};--soft:${n.soft};--muted:${n.muted};--line:${n.line};--inset:${n.inset};--band:${l.band};--ink:${l.ink};--lit:${l.text};`
}

function css(theme: EmbedTheme, color: LitColor): string {
  const vars =
    theme === 'auto'
      ? `:root{${schemeVars('light', color)}}@media (prefers-color-scheme: dark){:root{${schemeVars('dark', color)}}}`
      : `:root{${schemeVars(theme, color)}}`
  return (
    vars +
    'html{color-scheme:light dark}' +
    'body{margin:0;background:var(--page);color:var(--fg);font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
    '.band{background:var(--band);color:var(--ink);padding:10px 14px}' +
    '.band p{margin:0}.band .date{font-size:13px}.band .day{font:600 18px/1.3 Georgia,"Times New Roman",serif}' +
    'main{padding:4px 14px 10px}section{padding:8px 0;border-bottom:1px solid var(--line)}section:last-of-type{border-bottom:0}' +
    'h2{margin:0 0 2px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}' +
    'p{margin:0}.name{font-weight:600}.q{font-style:italic;color:var(--soft)}' +
    'a{color:var(--lit)}a:hover{text-decoration:none}' +
    '.btn{display:inline-block;margin-top:4px;padding:6px 12px;border-radius:999px;background:var(--band);color:var(--ink);text-decoration:none;font-weight:600}' +
    'footer{padding:6px 14px 10px;font-size:12px;color:var(--muted)}footer a{color:var(--muted)}'
  )
}

const link = (href: string, text: string, cls = '') =>
  `<a${cls ? ` class="${cls}"` : ''} href="${escapeHtml(href)}" target="_blank" rel="noopener">${escapeHtml(text)}</a>`

/** The whole page. Every value is escaped; links open in a new tab, outside the frame. */
export function embedHtml(data: EmbedData, { tiles, theme }: EmbedOptions): string {
  const { liturgical, base } = data
  const celebration = liturgical.celebrations[0]?.title ?? liturgical.season
  const parts: string[] = []
  const show = (t: EmbedTile) => tiles.includes(t)

  if (show('saint') && data.saint && data.saint !== celebration) {
    parts.push(
      `<section><h2>Saint of the day</h2><p class="name">${escapeHtml(data.saint)}</p></section>`,
    )
  }
  if (show('gospel')) {
    const cite = data.gospel ? `<p class="name">${escapeHtml(data.gospel)}</p>` : ''
    parts.push(
      `<section><h2>Today’s Gospel</h2>${cite}<p>${link(data.readingsLink, 'Read today’s readings at USCCB')}</p></section>`,
    )
  }
  if (show('question')) {
    parts.push(`<section><h2>To ponder</h2><p class="q">${escapeHtml(data.question)}</p></section>`)
  }
  if (show('quiz')) {
    parts.push(
      `<section><h2>Daily quiz</h2><p>Five questions on the faith, new every day.</p>${link(`${base}/quiz`, 'Take today’s quiz', 'btn')}</section>`,
    )
  }

  const band = show('day')
    ? `<header class="band"><p class="date">${escapeHtml(data.dateLabel)}</p><p class="day">${escapeHtml(celebration)}</p></header>`
    : ''

  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="robots" content="noindex">',
    `<title>Today — Catholic Daily Hub</title>`,
    `<style>${css(theme, liturgical.color)}</style>`,
    '</head>',
    '<body>',
    band,
    `<main>${parts.join('')}</main>`,
    `<footer>From ${link(base, 'Catholic Daily Hub')}: free, with no ads or tracking.</footer>`,
    '</body>',
    '</html>',
  ].join('\n')
}

/** The <iframe> snippet a parish pastes into its website. */
export function embedSnippet(base: string, { tiles, theme }: EmbedOptions): string {
  const q = new URLSearchParams()
  if (tiles.length !== EMBED_TILES.length) q.set('tiles', tiles.join(','))
  if (theme !== 'auto') q.set('theme', theme)
  const qs = q.toString()
  const height =
    70 + tiles.filter((t) => t !== 'day').length * 80 + (tiles.includes('day') ? 60 : 0)
  return `<iframe src="${base}/embed/today${qs ? `?${qs}` : ''}" title="Today from Catholic Daily Hub" width="100%" height="${height}" style="border:0;max-width:420px" loading="lazy"></iframe>`
}

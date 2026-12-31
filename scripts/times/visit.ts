// Visits parish websites so their times can be read by hand: the home page and up to five pages
// that look like they give Mass or confession times, one file a site. It picks out no times itself.
//
//   node --import ./scripts/times/register.mjs scripts/times/visit.ts <sites.json> <folder>
//
// sites.json: [{ "key": "st-mary", "url": "https://…", "extra": ["https://…/mass-times"] }]
// Sites already in the folder are left out, so run it again to go on. `why` in a site's file says
// why it has no pages: blocked (refuses automated visits), robots (asks not to be read) or down.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { htmlToText } from '@/lib/parishes/html'
import { each, get, type Page, refuses, rulesOf, sleep } from './web'

type Site = { key: string; url: string; extra?: string[] }
type Visit = {
  key: string
  url: string
  status: number
  error?: string
  why?: 'blocked' | 'robots' | 'down'
  pages: { url: string; text: string }[]
  links: string[]
}

const PAGES = 5
const WANTED: [RegExp, number][] = [
  [/mass(es)?[-_ /&]*(and|&)?[-_ ]*(times?|schedule|confession|reconcil)|horario/i, 9],
  [/(worship|liturgy).?schedule/i, 9],
  [/confess|reconcil|penance/i, 8],
  [/\bmass(es)?\b|schedule|times/i, 6],
  [/liturg|worship|weekly|sacraments?\b/i, 3],
  // A first page that only asks: the church, or its school?
  [/enter site|\/(church|parish)\/?\s/i, 2],
  [/contact|about|visit|new-?here|welcome/i, 1],
]
const UNWANTED =
  /school|bulletin|calendar|event|news|job|donat|festival|minister|intention|live.?stream|form/i
const FILE = /\.(pdf|jpe?g|png|docx?|ics|mp[34])$/i
const host = (url: URL) => url.hostname.replace(/^www\./, '')

/** Adds the site's own links that may lead to its times to `found`, with how likely each is. */
function linksOf(html: string, base: string, found: Map<string, number>) {
  for (const [, href, inside] of html.matchAll(
    /<a\b[^>]*href\s*=\s*["']([^"'#]+)[^>]*>([\s\S]*?)<\/a>/gi,
  )) {
    if (!URL.canParse(href.replaceAll('&amp;', '&'), base)) continue
    const url = new URL(href.replaceAll('&amp;', '&'), base)
    if (!/^https?:$/.test(url.protocol) || host(url) !== host(new URL(base))) continue
    if (FILE.test(url.pathname)) continue
    url.hash = ''
    const words = `${url.pathname} ${inside.replace(/<[^>]+>/g, ' ')}`
    const best = Math.max(0, ...WANTED.filter(([w]) => w.test(words)).map(([, n]) => n))
    const score = best - (UNWANTED.test(words) ? 3 : 0)
    if (score > 0) found.set(url.href, Math.max(score, found.get(url.href) ?? 0))
  }
}

async function visit({ key, url, extra = [] }: Site): Promise<Visit> {
  const asked = await rulesOf(new URL(url).origin)
  if (!asked.allows(url)) return { key, url, status: 0, why: 'robots', pages: [], links: [] }
  await sleep(asked.delayMs)
  const home = await get(url)
  const seen: Visit = { key, url: home.url, status: home.status, pages: [], links: [] }
  if (home.error) seen.error = home.error
  if (refuses(home)) return { ...seen, why: 'blocked' }
  if (home.status !== 200) return { ...seen, why: 'down' }
  const { origin } = new URL(home.url)
  const rules = origin === new URL(url).origin ? asked : await rulesOf(origin)
  if (!rules.allows(home.url)) return { ...seen, why: 'robots' }
  const found = new Map(extra.map((link) => [link, 10]))
  const opened = new Set([url, home.url])
  const keep = ({ url: at, html }: Page) => {
    seen.pages.push({ url: at, text: htmlToText(html) })
    linksOf(html, at, found)
  }
  keep(home)
  // The likeliest link each time, among all the pages opened so far.
  while (seen.pages.length <= PAGES + extra.length && opened.size < 12) {
    const [link] = [...found].filter(([l]) => !opened.has(l)).sort((a, b) => b[1] - a[1])[0] ?? []
    if (!link) break
    opened.add(link)
    if (!rules.allows(link)) continue
    await sleep(rules.delayMs)
    const page = await get(link)
    if (page.status === 200 && page.html && !refuses(page)) keep(page)
  }
  seen.links = [...found].sort((a, b) => b[1] - a[1]).map(([link]) => link)
  return seen
}

const [file, folder] = process.argv.slice(2)
if (!file || !folder) throw new Error('Usage: visit.ts <sites.json> <folder>')
mkdirSync(folder, { recursive: true })
const out = (key: string) => `${folder}/${key}.json`
const sites = (JSON.parse(readFileSync(file, 'utf8')) as Site[]).filter(
  (s) => !existsSync(out(s.key)),
)
await each(sites, 12, async (site) => {
  const got = await visit(site)
  writeFileSync(out(site.key), JSON.stringify(got, null, 1))
  console.log(site.key, got.why ?? `${got.pages.length} pages`, got.error ?? '')
})

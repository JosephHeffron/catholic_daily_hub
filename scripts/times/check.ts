// Checks saved times again: opens each church's source pages and lists the churches with a time
// that is no longer there, so only those are read again by hand. It changes nothing.
//
//   node --import ./scripts/times/register.mjs scripts/times/check.ts <report.json> [diocese …]
//
// Without a diocese it checks them all. A page that shows its times only in a browser is opened in
// one (Playwright's; CHROMIUM=<path> uses another). It looks for the time of day, not the day beside it, so a Mass that moved
// from Tuesday to Wednesday at the same hour is missed: read a few churches it passes by hand too.
import { writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { churchesOf } from '@/lib/parishes/timesData'
import { DIOCESES, type TimesChurch } from '@/lib/parishes/timesTable'
import { USER_AGENT } from '@/lib/utils/http'
import { missingTimes, plainText } from './find'
import { each, get, refuses, rulesOf, sleep } from './web'

const [report, ...slugs] = process.argv.slice(2)
if (!report || report.endsWith('/')) throw new Error('Usage: check.ts <report.json> [diocese …]')
const unknown = slugs.filter((s) => !DIOCESES.some((d) => d.slug === s))
if (unknown.length) throw new Error(`No such diocese: ${unknown.join(', ')}`)
const dioceses = DIOCESES.filter((d) => !slugs.length || slugs.includes(d.slug))
const churches = (await Promise.all(dioceses.map((d) => churchesOf(d.slug))))
  .flat()
  .filter((c) => c.masses?.length)

/** A page's text, or why there is none. */
type Read = { text: string } | { why: string }
const pages = new Map<string, Read>()
const pagesOf = (c: TimesChurch) => [...new Set([c.source!, c.confessionSource ?? c.source!])]
const unread = (c: TimesChurch) => pagesOf(c).flatMap((u) => whyNot(u) ?? [])
const whyNot = (url: string) => {
  const read = pages.get(url)
  return read && 'why' in read ? `${url}: ${read.why}` : undefined
}
const textOf = (url: string) => {
  const read = pages.get(url)
  return read && 'text' in read ? read.text : ''
}
const missing = (c: TimesChurch) =>
  missingTimes(c, textOf(c.source!), textOf(c.confessionSource ?? c.source!))

function bySite(urls: Set<string>): Map<string, string[]> {
  const sites = new Map<string, string[]>()
  for (const url of urls) {
    const { origin } = new URL(url)
    sites.set(origin, [...(sites.get(origin) ?? []), url])
  }
  return sites
}

// Each site one page at a time, with a pause between them; many sites at once.
const sites = bySite(new Set(churches.flatMap(pagesOf)))
const rules = new Map<string, Awaited<ReturnType<typeof rulesOf>>>()
await each([...sites], 10, async ([origin, urls]) => {
  const rule = await rulesOf(origin)
  rules.set(origin, rule)
  for (const url of urls) {
    if (!rule.allows(url)) {
      pages.set(url, { why: 'its robots.txt asks not to be read' })
      continue
    }
    await sleep(rule.delayMs)
    const page = await get(url)
    if (refuses(page)) pages.set(url, { why: 'refuses automated visits' })
    else if (page.status !== 200) pages.set(url, { why: page.error ?? `answered ${page.status}` })
    else if (!page.html) pages.set(url, { why: 'not a web page' })
    else pages.set(url, { text: plainText(page.html) })
  }
})

// Some pages put their times in with a script, so open those with something missing in a browser.
const again = new Set(
  churches
    .filter((c) => !unread(c).length && missing(c).length)
    .flatMap(pagesOf)
    .filter((url) => !whyNot(url)),
)
if (again.size) {
  console.log(`Opening ${again.size} pages in a browser`)
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
  const context = await browser.newContext({ userAgent: USER_AGENT })
  await each([...bySite(again)], 4, async ([origin, urls]) => {
    for (const url of urls) {
      await sleep(rules.get(origin)!.delayMs)
      const page = await context.newPage()
      try {
        await page.goto(url, { waitUntil: 'load', timeout: 40_000 })
        await page.waitForTimeout(3000)
        const texts = await Promise.all(
          page.frames().map((f) => f.content().then(plainText, () => '')),
        )
        pages.set(url, { text: `${textOf(url)} ${texts.join(' ')}` })
      } catch {
        // What the plain page said still stands.
      }
      await page.close()
    }
  })
  await browser.close()
}

const label = (c: TimesChurch) => ({ id: c.id, name: c.name, town: c.town, checked: c.checked })
const toRead = churches
  .filter((c) => !unread(c).length && missing(c).length)
  .map((c) => {
    const gone = missing(c)
    // None of its Masses: its times are in a picture or a PDF, or the page is another one now.
    const none = c.masses!.every((m) => gone.includes(`${m.day.slice(0, 3)} ${m.time}`))
    return { ...label(c), pages: pagesOf(c), missing: gone, none }
  })
const notOpened = churches
  .filter((c) => unread(c).length)
  .map((c) => ({ ...label(c), pages: unread(c) }))
const passed = churches.length - toRead.length - notOpened.length
writeFileSync(report, `${JSON.stringify({ passed, toRead, notOpened }, null, 2)}\n`)
console.log(
  `${churches.length} churches with times: ${passed} as saved, ${toRead.length} to read again, ` +
    `${notOpened.length} whose page didn’t open`,
)
for (const c of toRead)
  console.log(
    `READ ${c.name}, ${c.town}: ${c.none ? 'none of its Masses (a picture or a PDF?)' : c.missing.join(', ')}`,
  )
for (const c of notOpened) console.log(`SHUT ${c.name}, ${c.town}: ${c.pages.join('; ')}`)

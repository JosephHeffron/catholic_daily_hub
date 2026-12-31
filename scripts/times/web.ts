import { robotsAllows } from '@/lib/parishes/robots'
import { USER_AGENT } from '@/lib/utils/http'

// How the scripts here visit a website: under the site's own name, only where its robots.txt lets
// us, and slowly. Run them on addresses read by hand; the site itself uses lib/parishes/fetchSite.ts.

export const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms))

export type Page = {
  /** 0 when the site doesn't open. */
  status: number
  /** Where it ended, after any redirect. */
  url: string
  html: string
  error?: string
}

export async function get(url: string, seconds = 25): Promise<Page> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
      signal: AbortSignal.timeout(seconds * 1000),
    })
    const type = res.headers.get('content-type') ?? ''
    const html = !type || /html|text|xml/.test(type) ? await res.text() : ''
    return { status: res.status, url: res.url, html }
  } catch (e) {
    const { cause, name } = e as { cause?: { code?: string }; name: string }
    return { status: 0, url, html: '', error: cause?.code ?? name }
  }
}

const CHECK =
  /Just a moment\.\.\.|cf-chl|challenge-platform\/h|sgcaptcha|Incapsula|Pardon Our Interruption|Attention Required! \| Cloudflare|px-captcha/i

/** The site refuses automated visits: no time may be taken from it. */
export const refuses = ({ status, html }: Page) =>
  status === 401 ||
  status === 403 ||
  status === 429 ||
  (CHECK.test(html) && (status !== 200 || html.length < 15_000))

/** Names we answer to: the site's own, and Claude's when it reads a page for a person. */
const NAMES = ['catholicdailyhub', 'claude-user']

export type Rules = { allows: (url: string) => boolean; delayMs: number }

/** A site's robots.txt: which pages we may open, and how long to wait between them (1 to 10 s). */
export async function rulesOf(origin: string): Promise<Rules> {
  const { status, html } = await get(`${origin}/robots.txt`, 20)
  const txt = status === 200 && !/<html/i.test(html) ? html : ''
  const asked = Number(/crawl-delay:\s*([\d.]+)/i.exec(txt)?.[1] ?? 1)
  return {
    allows: (url) => {
      const { pathname, search } = new URL(url)
      return NAMES.every((name) => robotsAllows(txt, pathname + search, name))
    },
    delayMs: Math.min(10, Math.max(1, asked)) * 1000,
  }
}

/** Runs `work` on each item, `at` a time. */
export async function each<T>(items: T[], at: number, work: (item: T) => Promise<void>) {
  const queue = [...items]
  await Promise.all(
    Array.from({ length: at }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item)
    }),
  )
}

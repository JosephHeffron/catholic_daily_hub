import { cacheGet, cacheSet } from '@/lib/utils/cache'
import { safeFetch, type Getter } from './fetchSite'

// robots.txt (RFC 9309): we honour the group for our product token, else the "*" group.

export const ROBOTS_AGENT = 'catholicdailyhub'

type Rule = { allow: boolean; pattern: string }

/** Longer rules are ignored: no real path needs one. */
const MAX_RULE = 500

function parseGroups(txt: string): { agents: string[]; rules: Rule[] }[] {
  const groups: { agents: string[]; rules: Rule[] }[] = []
  let current: { agents: string[]; rules: Rule[] } | null = null
  let lastWasAgent = false
  for (const rawLine of txt.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*/, '').trim()
    const m = /^([a-z-]+)\s*:(.*)$/is.exec(line)
    if (!m) continue
    const field = m[1].toLowerCase()
    const value = m[2].trim()
    if (field === 'user-agent') {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] }
        groups.push(current)
      }
      current.agents.push(value.toLowerCase())
      lastWasAgent = true
    } else if ((field === 'allow' || field === 'disallow') && current) {
      if (value && value.length <= MAX_RULE)
        current.rules.push({ allow: field === 'allow', pattern: value })
      lastWasAgent = false
    } else {
      lastWasAgent = false
    }
  }
  return groups
}

/**
 * Whether a rule's path matches: `*` is any run of characters and a final `$` the end of the
 * path. It takes each piece between the stars at its first place after the one before, so it
 * never has to go back.
 */
function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$')
  const [first, ...rest] = (anchored ? pattern.slice(0, -1) : pattern).split('*')
  if (!path.startsWith(first)) return false
  let end = first.length
  if (rest.length === 0) return !anchored || end === path.length
  const last = anchored ? rest.pop()! : ''
  for (const piece of rest) {
    const at = path.indexOf(piece, end)
    if (at < 0) return false
    end = at + piece.length
  }
  return path.length - last.length >= end && path.endsWith(last)
}

/** Whether robots.txt lets our agent fetch `path` (path + query). */
export function robotsAllows(txt: string, path: string, agent = ROBOTS_AGENT): boolean {
  const groups = parseGroups(txt)
  const mine = groups.filter((g) => g.agents.some((a) => a !== '*' && agent.includes(a)))
  const chosen = mine.length ? mine : groups.filter((g) => g.agents.includes('*'))
  let best: Rule | null = null
  for (const rule of chosen.flatMap((g) => g.rules)) {
    if (!matches(rule.pattern, path)) continue
    if (
      !best ||
      rule.pattern.length > best.pattern.length ||
      (rule.pattern.length === best.pattern.length && rule.allow)
    )
      best = rule
  }
  return best ? best.allow : true
}

/** Fetches (and caches for a day) the site's robots.txt; a missing or unreadable file allows everything. */
export async function allowedByRobots(url: string, get?: Getter): Promise<boolean> {
  const u = new URL(url)
  const key = `robots:${u.origin}`
  let txt = await cacheGet<{ txt: string }>(key)
  if (!txt) {
    let body = ''
    try {
      const res = await safeFetch(`${u.origin}/robots.txt`, {
        accept: 'text/plain',
        types: ['text/plain'],
        get,
      })
      body = res?.body.slice(0, 100_000) ?? ''
    } catch {
      body = ''
    }
    txt = { txt: body }
    await cacheSet(key, txt, 24 * 3600)
  }
  return robotsAllows(txt.txt, u.pathname + u.search)
}

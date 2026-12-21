import { NextResponse, NextRequest } from 'next/server'

// Simple token bucket / fixed window hybrid per-IP for /api/*
// Enabled only when RATE_LIMIT is set (e.g., "100/m" or "100/60s").
// In-memory Map per instance (not shared across serverless instances).

const rate = process.env.RATE_LIMIT || ''

export type RateRecord = { count: number; reset: number }

const memory = new Map<string, RateRecord>()

/** Past this many keys, a new key first sweeps out every expired entry. */
export const MAX_KEYS = 10_000

/** Deletes every entry whose window has ended. */
export function pruneExpired(store: Map<string, RateRecord>, now: number) {
  for (const [key, rec] of store) if (rec.reset < now) store.delete(key)
}

/** Counts one request for `key`; false once the window's limit is reached. */
export function hit(
  store: Map<string, RateRecord>,
  key: string,
  now: number,
  cfg: { limit: number; windowMs: number },
): boolean {
  const rec = store.get(key)
  if (!rec || rec.reset < now) {
    if (rec) store.delete(key)
    if (store.size >= MAX_KEYS) pruneExpired(store, now)
    store.set(key, { count: 1, reset: now + cfg.windowMs })
    return true
  }
  if (rec.count >= cfg.limit) return false
  rec.count += 1
  return true
}

function parseRate(input: string): { limit: number; windowMs: number } | null {
  if (!input) return null
  // Accept forms: "100/m", "100/60s", "100/3600", "100 per minute" (basic)
  const m = input.trim().match(/(\d+)\s*\/?\s*(\d+)?\s*(s|m|h)?/i)
  if (!m) return null
  const limit = Number(m[1])
  let windowMs = 60000 // default minute
  if (m[2]) {
    const qty = Number(m[2])
    const unit = (m[3] || 's').toLowerCase()
    if (m[3]) {
      windowMs = unit === 'h' ? qty * 3600000 : unit === 'm' ? qty * 60000 : qty * 1000
    } else {
      // If only a number provided as denominator, treat as seconds
      windowMs = qty * 1000
    }
  } else if (m[3]) {
    const unit = m[3].toLowerCase()
    windowMs = unit === 'h' ? 3600000 : unit === 'm' ? 60000 : 1000
  }
  return { limit, windowMs }
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl
  if (!rate) return NextResponse.next() // disabled
  if (!pathname.startsWith('/api/')) return NextResponse.next()

  const cfg = parseRate(rate)
  if (!cfg) {
    // Fail closed if misconfigured to avoid abuse
    return new NextResponse(JSON.stringify({ error: 'Rate limiter misconfigured' }), {
      status: 503,
      headers: { 'content-type': 'application/json' },
    })
  }

  // NextRequest.ip was removed in Next 15; Vercel sets x-real-ip / x-forwarded-for.
  const ip =
    req.headers.get('x-real-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  const key = `rl:${ip}`
  if (!hit(memory, key, Date.now(), cfg)) {
    return new NextResponse(JSON.stringify({ error: 'Too Many Requests' }), {
      status: 429,
      headers: { 'content-type': 'application/json' },
    })
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/api/:path*'],
}

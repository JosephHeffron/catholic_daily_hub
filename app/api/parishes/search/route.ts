import { NextResponse } from 'next/server'
import { z } from 'zod'
import { countSearch } from '@/lib/analytics/counts'
import { findParishes } from '@/lib/parishes/directory'
import { RADIUS_OPTIONS, roundCoord } from '@/lib/parishes/distance'
import { geocode } from '@/lib/parishes/geocode'
import { allowSearch, clientIp, LIMIT_MESSAGE, RETRY_AFTER_SECONDS } from '@/lib/parishes/limit'
import type { ParishSearchEvent, ParishSearchResult } from '@/lib/parishes/types'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const UNAVAILABLE_MESSAGE =
  'The parish directory is unavailable right now. Please try again shortly.'
const PARTIAL_MESSAGE =
  "OpenStreetMap's full parish directory is busy, so this list comes from a backup search; some parishes may be missing."
const BUSY_MESSAGE =
  "OpenStreetMap's parish directory is busy right now, so no churches could be listed. Please try again shortly."

// POST, not GET, so a visitor's location never sits in a URL (and so in request logs).
const Radius = z.number().refine((r) => (RADIUS_OPTIONS as readonly number[]).includes(r))
const Body = z.union([
  z.object({
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    radius: Radius,
  }),
  z.object({ q: z.string().trim().min(2).max(100), radius: Radius }),
])

export async function POST(req: Request) {
  let body: z.infer<typeof Body>
  try {
    body = Body.parse(await req.json())
  } catch {
    return NextResponse.json(
      { error: 'Send a location or a ZIP code/city, and a radius of 5, 10, 25 or 50 miles.' },
      { status: 400 },
    )
  }

  // Before any geocoding or directory work: a search can take most of a minute.
  if (!(await allowSearch(clientIp(req.headers)))) {
    return NextResponse.json(
      { error: LIMIT_MESSAGE },
      { status: 429, headers: { 'Retry-After': String(RETRY_AFTER_SECONDS) } },
    )
  }

  let center: ParishSearchResult['center']
  if ('q' in body) {
    try {
      const place = await geocode(body.q)
      if (!place) {
        await countSearch(req, 'none')
        return NextResponse.json(
          { error: `We couldn't find "${body.q}". Try a 5-digit ZIP code or "City, State".` },
          { status: 404 },
        )
      }
      center = { lat: roundCoord(place.lat), lon: roundCoord(place.lon), label: place.label }
    } catch (err) {
      console.warn(
        `[parishes] geocoding failed: ${err instanceof Error ? err.message : String(err)}`,
      )
      return NextResponse.json(
        { error: 'Place search is unavailable right now. Please try again shortly.' },
        { status: 503 },
      )
    }
  } else {
    center = { lat: roundCoord(body.lat), lon: roundCoord(body.lon) }
  }

  // From here the answer is a stream of NDJSON events, so the page can show the first
  // churches while the rest are still being looked up.
  const radiusMiles = body.radius
  const counted = countSearch(req, 'q' in body ? 'place' : 'near', center, radiusMiles)
  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // Once the visitor has gone the stream is closed: nothing more to send, and no error.
      const send = (event: ParishSearchEvent) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
        } catch {}
      }
      try {
        // req.signal aborts when the visitor leaves, so the backup starts no more searches.
        // On Vercel only because vercel.json sets supportsCancellation for this route.
        const { parishes, partial } = await findParishes(
          center.lat,
          center.lon,
          radiusMiles,
          (found) => send({ type: 'progress', center, radiusMiles, parishes: found }),
          req.signal,
        )
        send({
          type: 'done',
          center,
          radiusMiles,
          parishes,
          ...(partial ? { message: parishes.length ? PARTIAL_MESSAGE : BUSY_MESSAGE } : {}),
        })
      } catch (err) {
        console.warn(
          `[parishes] directory search failed: ${err instanceof Error ? err.message : String(err)}`,
        )
        send({ type: 'error', message: UNAVAILABLE_MESSAGE })
      }
      await counted
      try {
        controller.close()
      } catch {}
    },
  })
  return new Response(stream, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

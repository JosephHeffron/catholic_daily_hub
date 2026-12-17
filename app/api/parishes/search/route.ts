import { NextResponse } from 'next/server'
import { z } from 'zod'
import { findParishes } from '@/lib/parishes/directory'
import { RADIUS_OPTIONS, roundCoord } from '@/lib/parishes/distance'
import { geocode } from '@/lib/parishes/geocode'
import type { ParishSearchResult } from '@/lib/parishes/types'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

const PARTIAL_MESSAGE =
  "OpenStreetMap's full parish directory is busy, so this is a shorter list from a backup search; some parishes may be missing."

// POST, not GET, so a visitor's location never sits in a URL (and so in request logs).
const Radius = z.number().refine(r => (RADIUS_OPTIONS as readonly number[]).includes(r))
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

  let center: ParishSearchResult['center']
  if ('q' in body) {
    try {
      const place = await geocode(body.q)
      if (!place) {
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

  try {
    const { parishes, partial } = await findParishes(center.lat, center.lon, body.radius)
    return NextResponse.json({
      center,
      radiusMiles: body.radius,
      parishes,
      ...(partial ? { message: PARTIAL_MESSAGE } : {}),
    } satisfies ParishSearchResult)
  } catch (err) {
    console.warn(
      `[parishes] directory search failed: ${err instanceof Error ? err.message : String(err)}`,
    )
    return NextResponse.json(
      {
        center,
        radiusMiles: body.radius,
        parishes: [],
        message: 'The parish directory is unavailable right now. Please try again shortly.',
      } satisfies ParishSearchResult,
      { status: 503 },
    )
  }
}

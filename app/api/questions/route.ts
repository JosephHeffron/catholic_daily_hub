import { NextResponse } from 'next/server'
import { ID } from '@/lib/board/posts'
import { boardPage, PAGES_MAX, threadView } from '@/lib/board/view'
import { StoreUnavailable } from '@/lib/store'

export const dynamic = 'force-dynamic'

// The CDN keeps each answer for a minute, so many readers cost one look in the database. Browsers
// ask each time, so what the owner hides isn't shown from an old copy.
const SHARED = { 'Cache-Control': 'public, max-age=0, s-maxage=60' }

/**
 * GET /api/questions, ?page=2 or ?id=<question> → the question board, for everyone (Unit 125).
 * Anything else in the address is refused before the database is asked, since each address is kept
 * by the CDN on its own.
 */
export async function GET(req: Request) {
  const params = [...new URL(req.url).searchParams]
  const [name, value] = params[0] ?? ['page', '1']
  const page = name === 'page' && /^\d{1,2}$/.test(value) ? Number(value) : 0
  if (params.length > 1 || !(name === 'id' ? ID.test(value) : page >= 1 && page <= PAGES_MAX))
    return NextResponse.json({ error: 'There is no such page.' }, { status: 400, headers: SHARED })
  try {
    const found = name === 'id' ? await threadView(value) : await boardPage(page)
    return found
      ? NextResponse.json(found, { headers: SHARED })
      : NextResponse.json(
          { error: 'This isn’t here any more. It may have been deleted.' },
          { status: 404, headers: SHARED },
        )
  } catch (err) {
    if (!(err instanceof StoreUnavailable)) throw err
    return NextResponse.json(
      { error: 'The questions can’t be loaded right now. Please try again later.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}

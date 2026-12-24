import { NextResponse } from 'next/server'
import type { z } from 'zod'
import { StoreUnavailable } from '@/lib/store'
import { isOwner, SESSION_SECONDS, sessionAccount, type SignedIn } from './accounts'
import { LIMIT_MESSAGE } from './limit'

// What the account and owner routes share: the sign-in cookie, the check that a request came from
// our own pages, and answers that are never cached. SERVER ONLY.

const production = () => process.env.NODE_ENV === 'production'
/** __Host-: the browser accepts it only over HTTPS, for this exact site. Local dev has no HTTPS. */
const cookieName = () => (production() ? '__Host-session' : 'session')

function cookie(value: string, maxAge: number): string {
  const secure = production() ? '; Secure' : ''
  // HttpOnly: scripts can't read it. Lax: other sites' forms and scripts can't send it.
  return `${cookieName()}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`
}

export const signInCookie = (token: string) => ({ 'Set-Cookie': cookie(token, SESSION_SECONDS) })
export const signOutCookie = () => ({ 'Set-Cookie': cookie('', 0) })

export function sessionToken(req: Request): string | null {
  for (const part of (req.headers.get('cookie') ?? '').split(';')) {
    const [name, value] = part.trim().split('=')
    if (name === cookieName() && value && /^[\w-]{20,100}$/.test(value)) return value
  }
  return null
}

export function reply(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store', ...headers },
  })
}
export const refuse = (error: string, status = 400, more: object = {}) =>
  reply({ error, ...more }, status)
export const tooMany = () => reply({ error: LIMIT_MESSAGE }, 429, { 'Retry-After': '3600' })

export async function signedIn(req: Request): Promise<SignedIn | null> {
  const token = sessionToken(req)
  return token ? sessionAccount(token) : null
}

/** The owner, signed in with their own password, or null. */
export async function signedInOwner(req: Request): Promise<SignedIn | null> {
  const me = await signedIn(req)
  return me && !me.mustChange && isOwner(me.account) ? me : null
}

/** Browsers name the page's site in Origin on every POST and DELETE; ours must match. */
function fromOurPages(req: Request): boolean {
  const origin = req.headers.get('origin')
  try {
    return !!origin && new URL(origin).host === req.headers.get('host')
  } catch {
    return false
  }
}

/** The request's JSON if it came from our pages and fits `schema`, else the answer to send. */
export async function readBody<T>(
  req: Request,
  schema: z.ZodType<T>,
): Promise<{ body: T } | { answer: NextResponse }> {
  if (!fromOurPages(req)) return { answer: refuse('Please use the form on our site.', 403) }
  const parsed = schema.safeParse(await req.json().catch(() => null))
  return parsed.success
    ? { body: parsed.data }
    : { answer: refuse('Please fill in every field and try again.') }
}

/** Runs a route; when the database can't be reached, says so instead of failing. */
export async function guarded(run: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await run()
  } catch (err) {
    if (!(err instanceof StoreUnavailable)) throw err
    return refuse('Accounts are unavailable right now. Please try again later.', 503)
  }
}

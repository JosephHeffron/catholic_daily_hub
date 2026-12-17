/** Identifies the site to the sources it reads (Wikimedia asks every client for one). */
export const USER_AGENT = 'CatholicDailyHub/1.0 (daily Catholic calendar site)'

type FetchOptions = {
  timeoutMs?: number
  accept?: string
  revalidate?: number
  /** A form body makes this a POST (application/x-www-form-urlencoded). */
  form?: Record<string, string>
}

/**
 * fetch with a timeout and our User-Agent, cached by Next for `revalidate` seconds.
 * Rejects on network errors and timeouts, like fetch; callers check `res.ok`.
 */
export async function fetchWithTimeout(
  url: string,
  { timeoutMs = 4000, accept = '*/*', revalidate, form }: FetchOptions = {},
): Promise<Response> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, {
      headers: {
        Accept: accept,
        'User-Agent': USER_AGENT,
        ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      },
      ...(form ? { method: 'POST', body: new URLSearchParams(form).toString() } : {}),
      signal: controller.signal,
      ...(revalidate ? { next: { revalidate } } : {}),
    })
  } finally {
    clearTimeout(timeout)
  }
}

/** Identifies the site to the sources it reads (Wikimedia asks every client for one). */
export const USER_AGENT = 'CatholicDailyHub/1.0 (daily Catholic calendar site)'

/**
 * fetch with a timeout and our User-Agent, cached by Next for `revalidate` seconds.
 * Rejects on network errors and timeouts, like fetch; callers check `res.ok`.
 */
export async function fetchWithTimeout(
  url: string,
  { timeoutMs = 4000, accept = '*/*', revalidate }: { timeoutMs?: number; accept?: string; revalidate?: number } = {},
): Promise<Response> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, {
      headers: { Accept: accept, 'User-Agent': USER_AGENT },
      signal: controller.signal,
      ...(revalidate ? { next: { revalidate } } : {}),
    })
  } finally {
    clearTimeout(timeout)
  }
}

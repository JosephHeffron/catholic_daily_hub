import { expect, test } from '@playwright/test'

// What only the production build does: page caching, the final headers and the service worker.
test.skip(!process.env.CI, 'needs the production build')

for (const path of [
  '/calendar/2026/12',
  '/calendar/2026/12/25',
  '/sunday/2026/12/27',
  '/bulletin/2026/12/27',
])
  test(`${path} is cached after its first visit`, async ({ request }) => {
    expect((await request.get(path)).status()).toBe(200)
    // Polled: an older build answers STALE until its copy has been refreshed.
    await expect.poll(async () => (await request.get(path)).headers()['x-nextjs-cache']).toBe('HIT')
  })

test('dated pages still refuse bad dates and move on to Sunday', async ({ request }) => {
  for (const path of [
    '/calendar/2026/13',
    '/calendar/2026/02/30',
    '/sunday/2026/02/30',
    '/bulletin/2026/02/30',
  ])
    expect((await request.get(path)).status(), path).toBe(404)
  for (const section of ['sunday', 'bulletin'])
    // Twice: the second answer comes from the cache.
    for (let i = 0; i < 2; i++) {
      const res = await request.get(`/${section}/2026/12/23`, { maxRedirects: 0 })
      expect(res.status()).toBe(307)
      expect(res.headers()['location']).toBe(`/${section}/2026/12/27`)
    }
})

test('pages name no framework and connect only to us and Wikimedia', async ({ request }) => {
  for (const path of ['/', '/serwist/sw.js']) {
    const headers = (await request.get(path)).headers()
    expect(headers['x-powered-by'], path).toBeUndefined()
    expect(headers['content-security-policy'], path).toContain(
      "connect-src 'self' https://upload.wikimedia.org;",
    )
  }
})

test('the sacred art loads through the service worker', async ({ page, context }) => {
  const pixel = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
    'base64',
  )
  const byWorker: boolean[] = []
  // On the context, not the page: only this sees the requests the worker makes.
  await context.route('https://upload.wikimedia.org/**', (route) => {
    byWorker.push(route.request().serviceWorker() !== null)
    return route.fulfill({ status: 200, contentType: 'image/png', body: pixel })
  })
  await page.goto('/offline')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await page.goto('/calendar/2026/12/25')
  const img = page.locator('[data-card="art"]').getByRole('img')
  await img.scrollIntoViewIfNeeded()
  await expect
    .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth))
    .toBe(1)
  expect(byWorker).toContain(true)
})

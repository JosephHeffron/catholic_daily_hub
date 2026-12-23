import { expect, test } from '@playwright/test'

// What only the production build does: page caching, the final headers and the service worker.
test.skip(!process.env.CI, 'needs the production build')

for (const path of ['/calendar/2026/12', '/sunday/2026/12/27', '/bulletin/2026/12/27'])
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

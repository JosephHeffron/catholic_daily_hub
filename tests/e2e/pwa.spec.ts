import { test, expect } from '@playwright/test'

test('manifest, icons, robots and sitemap are served', async ({ request }) => {
  const manifest = await request.get('/manifest.webmanifest')
  expect(manifest.ok()).toBeTruthy()
  const json = await manifest.json()
  for (const icon of json.icons as { src: string }[]) {
    const res = await request.get(icon.src)
    expect(res.ok(), icon.src).toBeTruthy()
    expect(res.headers()['content-type']).toBe('image/png')
  }
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap: https://')
  expect((await request.get('/sitemap.xml')).ok()).toBeTruthy()
})

test('the sharing image and RSS feed are served', async ({ request, page }) => {
  await page.goto('/')
  const og = await page.locator('meta[property="og:image"]').getAttribute('content')
  expect(og).toMatch(/\/opengraph-image/)
  const image = await request.get(new URL(og!).pathname)
  expect(image.ok()).toBeTruthy()
  expect(image.headers()['content-type']).toBe('image/png')

  const feedHref = await page
    .locator('link[rel="alternate"][type="application/rss+xml"]')
    .getAttribute('href')
  expect(feedHref).toContain('/feed.xml')
  const feed = await request.get('/feed.xml')
  expect(feed.ok()).toBeTruthy()
  expect(await feed.text()).toContain('<rss version="2.0"')
})

test('the service worker script is served with root scope allowed', async ({ request }) => {
  const sw = await request.get('/serwist/sw.js')
  expect(sw.ok()).toBeTruthy()
  expect(sw.headers()['service-worker-allowed']).toBe('/')
})

test('the offline page renders', async ({ page }) => {
  await page.goto('/offline')
  await expect(page.getByRole('heading', { name: 'You’re offline' })).toBeVisible()
})

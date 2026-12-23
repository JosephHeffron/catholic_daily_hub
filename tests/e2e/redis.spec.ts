import { expect, test } from '@playwright/test'
import { FOOTER, NAV } from '@/lib/layout/nav'

// Production keeps its cache in Redis, which changes how Next renders a page: one built for caching
// answers 500 if it reads Redis. So CI runs the site with a stand-in (redis.mjs), and here every
// main page must load. The first visit is the one that failed, so the dates are used nowhere else.
test.skip(!process.env.CI, 'needs the production build and the stand-in Redis')

const menu = [...NAV, ...FOOTER].flatMap((e) => ('items' in e ? e.items : [e])).map((l) => l.href)
const pages = [...new Set(menu), '/api/today', '/embed/today', '/feed.xml', '/health']

for (const path of pages)
  test(`${path} loads with Redis`, async ({ request }) => {
    expect((await request.get(path)).status()).toBe(200)
  })

for (const [name, path] of [
  ['day', (month: string) => `/calendar/2027/${month}/09`],
  ['month', (month: string) => `/calendar/2029/${month}`],
  ['Sunday', (month: string) => `/sunday/2027/${month}/${month === '05' ? '16' : '13'}`],
  ['bulletin', (month: string) => `/bulletin/2027/${month}/${month === '05' ? '16' : '13'}`],
] as const)
  test(`a ${name} page loads with Redis on its first and second visits`, async ({ request }, {
    project,
  }) => {
    // Its own month for each project, so that both make a first visit.
    const url = path(project.name === 'mobile' ? '06' : '05')
    for (const visit of ['first', 'second'])
      expect((await request.get(url, { maxRedirects: 0 })).status(), `${visit} visit`).toBe(200)
  })

test('the site really keeps its cache in Redis', async ({ request }) => {
  const redis = process.env.UPSTASH_REDIS_REST_URL
  expect(redis, 'CI must set UPSTASH_REDIS_REST_URL').toBeTruthy()
  await request.get('/calendar/2027/07/09')
  const keys: string[] = await (await request.get(redis!)).json()
  expect(keys.filter((key) => key.endsWith('2027-07-09'))).not.toEqual([])
})

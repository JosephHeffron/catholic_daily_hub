import { expect, test, type Browser, type Page } from '@playwright/test'

// Everyone gets the same Daily Quiz on a given day (the site's day, Eastern time).

// `page.route` can't see requests the service worker makes.
test.use({ serviceWorkers: 'block' })

const DAY_MS = 24 * 3600 * 1000

/** The question on screen and its choices, in order. */
async function shown(page: Page) {
  const choices = page.locator('.card ul button')
  await expect(choices).toHaveCount(4)
  return {
    question: await page.locator('.card h2').first().innerText(),
    choices: await choices.allInnerTexts(),
  }
}

/** What the browser does when the visitor comes back to a page left open. */
const comeBack = (page: Page) =>
  page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))

/** The page asking for its new content, not the menu's link to /quiz being prefetched. */
const isRefresh = (url: string, headers: Record<string, string>) =>
  new URL(url).pathname === '/quiz' && headers['rsc'] === '1' && !headers['next-router-prefetch']

/** Takes the whole quiz as a new visitor: what they saw, and the day of each question's quiz. */
async function takeQuiz(browser: Browser, timezoneId: string) {
  const context = await browser.newContext({ timezoneId, serviceWorkers: 'block' })
  const page = await context.newPage()
  await page.goto('/quiz')
  const seen = []
  const days = new Set<string>()
  for (let i = 1; i <= 5; i++) {
    seen.push(await shown(page))
    await page.locator('.card ul button').first().click()
    await page.getByRole('button', { name: i < 5 ? 'Next question' : 'See my score' }).click()
    days.add(await page.evaluate(() => JSON.parse(localStorage.dailyQuiz).date as string))
  }
  await context.close()
  return { seen, days }
}

test('visitors in different time zones get the same questions, in the same order', async ({
  browser,
}) => {
  const both = async () => [
    await takeQuiz(browser, 'Asia/Tokyo'),
    await takeQuiz(browser, 'America/Los_Angeles'),
  ]
  let [tokyo, losAngeles] = await both()
  // The quiz changes at midnight Eastern. If that came partway through, both take the new day's.
  if (new Set([...tokyo.days, ...losAngeles.days]).size > 1) [tokyo, losAngeles] = await both()
  expect([...losAngeles.days]).toEqual([...tokyo.days])
  expect(new Set(tokyo.seen.map((q) => q.question)).size).toBe(5)
  expect(losAngeles.seen).toEqual(tokyo.seen)
})

test('a quiz left open overnight becomes the new day’s quiz when the visitor returns', async ({
  page,
}) => {
  // The server's day can't be moved, so its answer is given tomorrow's date here.
  await page.clock.install()
  await page.goto('/quiz')
  await page.locator('.card ul button').first().click()
  await expect(page.getByText(/^(Correct!|Not quite\.)/)).toBeVisible()
  const today = await page.evaluate(() => JSON.parse(localStorage.dailyQuiz).date as string)
  const tomorrow = new Date(Date.parse(today) + DAY_MS).toISOString().slice(0, 10)
  let refreshes = 0
  await page.route('**/quiz*', async (route) => {
    if (!isRefresh(route.request().url(), route.request().headers())) return route.continue()
    refreshes++
    const response = await route.fetch()
    await route.fulfill({
      response,
      body: (await response.text()).replaceAll(`"${today}"`, `"${tomorrow}"`),
    })
  })

  await comeBack(page)
  await page.clock.runFor(1000)
  expect(refreshes, 'the same day').toBe(0)
  await expect(page.getByText(/^(Correct!|Not quite\.)/)).toBeVisible()

  await page.clock.setSystemTime(Date.now() + DAY_MS)
  await comeBack(page)
  await expect(page.getByText(/^(Correct!|Not quite\.)/)).toHaveCount(0)
  await expect(page.getByText(/Question 1 of 5/i)).toBeVisible()
  expect(refreshes, 'the next day').toBe(1)
})

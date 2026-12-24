import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { fromNewAddress, signUp } from './member'

// The worker's own requests don't carry the test's address (tests/e2e/account.spec.ts).
test.use({ serviceWorkers: 'block' })
test.beforeEach(({ page }) => fromNewAddress(page))

/** Answers the quiz on screen, right or wrong as told, by looking up each answer first. */
async function play(page: Page, marks: boolean[], questions: { id: string }[]) {
  for (const [i, right] of marks.entries()) {
    await expect(page.getByText(`Question ${i + 1} of ${marks.length}`)).toBeVisible()
    const { id } = questions[i]
    const res = await page.request.post('/api/quiz/check', { data: { id, choice: 0 } })
    const { answer } = (await res.json()) as { answer: number }
    await page
      .locator('.card ul button')
      .nth(right ? answer : (answer + 1) % 4)
      .click()
    const last = i === marks.length - 1
    await page.getByRole('button', { name: last ? 'See my score' : 'Next question' }).click()
  }
}
const row = (page: Page, name: string) =>
  page.getByRole('row').filter({ has: page.getByRole('rowheader', { name }) })

for (const colorScheme of ['light', 'dark'] as const)
  test(`a member sees what they excel in and what to practice (${colorScheme})`, async ({
    page,
  }) => {
    test.setTimeout(90_000)
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await signUp(page)
    await expect(page.getByRole('heading', { name: 'Your quiz stats' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Take today’s quiz' })).toBeVisible()

    for (const [subject, right] of [
      ['latin', 9],
      ['geography', 4],
    ] as const) {
      await page.goto(`/learn?category=${subject}`)
      await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(1)
      await page.getByRole('radio', { name: '10', exact: true }).check()
      const quiz = page.waitForResponse('**/api/learn')
      await page.getByRole('button', { name: 'Start quiz' }).click()
      const { questions } = await (await quiz).json()
      await play(
        page,
        Array.from({ length: 10 }, (_, i) => i < right),
        questions,
      )
      await expect(page.getByText('Added to your stats.')).toBeVisible()
    }

    await page.getByRole('link', { name: 'See how you’re doing' }).click()
    const card = (title: string) =>
      page.getByRole('heading', { name: title, exact: true }).locator('..')
    await expect(card('You excel in')).toContainText('Latin')
    await expect(card('You excel in')).toContainText('90%')
    await expect(card('Keep practicing')).toContainText('Biblical Geography')
    await expect(card('Keep practicing')).toContainText('40%')
    await expect(row(page, 'Latin')).toContainText('10 answered')
    await expect(row(page, 'Prayers')).toContainText('No answers yet')
    await expect(row(page, 'Prayers').getByRole('link')).toHaveAttribute(
      'href',
      '/learn?category=prayers',
    )
    await page.getByText('By difficulty').click()
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([])
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0)

    // A subject to work on opens Learn on that subject alone.
    await card('Keep practicing').getByRole('link', { name: 'Biblical Geography' }).click()
    await expect(page.getByRole('checkbox', { name: 'Biblical Geography' })).toBeChecked()
    await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(1)
  })

test('the Daily Quiz counts once, also when finished before signing in', async ({ page }) => {
  test.setTimeout(60_000)
  const asked: string[] = []
  page.on('request', (r) => {
    if (r.url().endsWith('/api/account/stats') && r.method() === 'POST') asked.push(r.url())
  })
  await page.goto('/quiz')
  for (let i = 1; i <= 5; i++) {
    await page.locator('.card ul button').first().click()
    await page.getByRole('button', { name: i < 5 ? 'Next question' : 'See my score' }).click()
  }
  await expect(page.getByRole('link', { name: 'Sign in or create a free account' })).toBeVisible()
  expect(asked).toEqual([])

  await signUp(page)
  await page.goto('/quiz')
  await expect(page.getByText('Added to your stats.')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Added to your stats.')).toBeVisible()
  expect(asked).toHaveLength(1)

  await page.goto('/account#quiz-stats')
  await expect(page.getByText(/^1 quiz taken, \d+% right\.$/)).toBeVisible()
  await page.getByText('Show as a list').click()
  await expect(page.getByRole('listitem').filter({ hasText: /: [0-5] of 5$/ })).toHaveCount(1)
})

test('on a shared computer, a Daily Quiz counts for one person only', async ({ page }) => {
  await signUp(page)
  await page.goto('/quiz')
  for (let i = 1; i <= 5; i++) {
    await page.locator('.card ul button').first().click()
    await page.getByRole('button', { name: i < 5 ? 'Next question' : 'See my score' }).click()
  }
  await expect(page.getByText('Added to your stats.')).toBeVisible()
  await page.goto('/account')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()

  await signUp(page)
  await page.goto('/quiz')
  await expect(page.getByText('This quiz is already in another account’s stats.')).toBeVisible()
  await page.goto('/account')
  await expect(page.getByText('Finish a quiz while you’re signed in')).toBeVisible()
})

test('a quiz that couldn’t be counted says so and can be sent again', async ({ page }) => {
  await signUp(page)
  let down = true
  await page.route('**/api/account/stats', (route) =>
    down && route.request().method() === 'POST' ? route.abort() : route.continue(),
  )
  await page.goto('/quiz')
  for (let i = 1; i <= 5; i++) {
    await page.locator('.card ul button').first().click()
    await page.getByRole('button', { name: i < 5 ? 'Next question' : 'See my score' }).click()
  }
  await expect(page.getByText('This wasn’t added to your stats.')).toBeVisible()
  down = false
  await page.getByRole('button', { name: 'Add it again' }).click()
  await expect(page.getByText('Added to your stats.')).toBeVisible()
})

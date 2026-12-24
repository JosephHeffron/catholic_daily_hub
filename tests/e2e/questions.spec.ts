import { expect, test, type Page } from '@playwright/test'
import {
  canBeOwner,
  expectAccessible,
  fromNewAddress,
  newName,
  PASSWORD,
  signInAsOwner,
  signUp,
} from './member'

// The worker's own requests don't carry the test's address (tests/e2e/account.spec.ts).
test.use({ serviceWorkers: 'block' })
test.beforeEach(({ page }) => fromNewAddress(page))

const field = (page: Page, label: string) => page.getByLabel(label, { exact: true })
const noSideScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0)

test('anyone can read the board, and that asks nothing about accounts', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (r) => {
    if (/^\/api\/(account|owner)/.test(new URL(r.url()).pathname)) asked.push(r.url())
  })
  const thread = {
    id: `p${'a'.repeat(18)}`,
    kind: 'question',
    title: 'Why do we use incense?',
    text: '<b>Not bold</b> https://spam.example\nA second line.',
    by: 'Agnes',
    at: '2026-12-20T15:00:00.000Z',
  }
  await page.route('**/api/questions**', (route) =>
    route.fulfill({
      json: route.request().url().includes('id=')
        ? { thread, replies: [{ ...thread, id: `p${'b'.repeat(18)}`, kind: 'reply', title: '' }] }
        : { threads: [{ ...thread, replies: 1 }], more: true },
    }),
  )
  await page.goto('/questions')
  await expect(page.getByRole('heading', { name: 'Questions', level: 1 })).toBeVisible()
  await expect(page.getByText('1 reply')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Older' })).toHaveAttribute(
    'href',
    '/questions?page=2',
  )
  await expect(page.getByRole('link', { name: 'What you’ve written' })).toHaveCount(0)
  await page.getByRole('link', { name: thread.title }).click()
  await expect(page.getByRole('heading', { name: thread.title, level: 2 })).toBeVisible()
  await expect(page).toHaveTitle(/^Why do we use incense\?/)
  // Plain text: tags show as typed, and an address isn't a link.
  await expect(page.getByText('<b>Not bold</b> https://spam.example').first()).toBeVisible()
  await expect(page.getByRole('link', { name: /spam/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^(Report|Delete|Hide)/ })).toHaveCount(0)
  expect(asked).toEqual([])
  await page.getByRole('link', { name: 'All questions' }).click()
  await expect(page).toHaveTitle('Questions — Catholic Daily Hub')
})

test('says so when a question is gone, or the board can’t be loaded', async ({ page }) => {
  await page.goto(`/questions?id=p${'0'.repeat(18)}`)
  await expect(page.getByText('This isn’t here any more.')).toBeVisible()
  await page.route('**/api/questions', (route) => route.abort())
  await page.goto('/questions')
  await expect(page.getByText('Couldn’t reach the site.')).toBeVisible()
})

for (const colorScheme of ['light', 'dark'] as const)
  test(`a visitor signs up on the form, and their first question waits (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await page.goto('/questions')
    await page.getByRole('link', { name: 'Ask or write' }).click()
    await page.getByRole('button', { name: 'Create an account' }).click()
    const name = newName()
    await field(page, 'Username').fill(name)
    await field(page, 'Email').fill(`${name}@example.com`)
    await field(page, 'Password').fill(PASSWORD)
    await page.getByRole('checkbox', { name: /13 or older/ }).check()
    await page.getByRole('button', { name: 'Create my account' }).click()
    await expect(page.getByRole('heading', { name: 'What would you like to write?' })).toBeFocused()
    await expect(page.getByText('Your first one is checked before it appears.')).toBeVisible()
    await page.getByRole('button', { name: 'Ask', exact: true }).click()
    await expect(page.getByText('Write your question.')).toBeVisible()
    await expect(field(page, 'Your question')).toBeFocused()
    await expectAccessible(page)
    await noSideScroll(page)
    const title = `What is a novena, ${name}?`
    await field(page, 'Your question').fill(title)
    await page.getByRole('button', { name: 'Ask', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Thank you' })).toBeFocused()

    await page.getByRole('link', { name: 'What you’ve written' }).click()
    const item = page.getByRole('listitem').filter({ hasText: title })
    await expect(item).toContainText('Waiting to be checked')
    await expectAccessible(page)
    page.once('dialog', (d) => d.accept())
    await item.getByRole('button', { name: 'Delete' }).click()
    await expect(item).toHaveCount(0)
    await expect(page.getByText('Nothing yet.')).toBeVisible()
  })

test('the owner approves a first post, then a talk, a report and hiding', async ({
  page,
  browser,
}) => {
  test.skip(!canBeOwner, 'needs OWNER_USERNAME and Redis')
  test.setTimeout(90_000)
  const name = await signUp(page)
  const title = `Notes on Lent by ${name}`
  await page.goto('/questions?write=1')
  await page.getByRole('button', { name: 'A post', exact: true }).click()
  await field(page, 'Title').fill(title)
  await field(page, 'Your post').fill('Forty days.\n\nWith https://example.com in them.')
  await page.getByRole('button', { name: 'Post', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Thank you' })).toBeVisible()

  const owner = await signInAsOwner(browser)
  await owner.goto('/owner')
  const waits = owner.getByRole('listitem').filter({ hasText: title })
  await expect(waits).toContainText('Forty days.')
  await expectAccessible(owner)
  await waits.getByRole('button', { name: 'Approve' }).click()
  await expect(owner.getByText('Approved. What they write now appears at once.')).toBeVisible()
  await expect(waits).toHaveCount(0)

  // Now it is on the board, and the owner replies there.
  await owner.goto('/questions')
  await owner.getByRole('link', { name: title }).click()
  await owner.getByRole('button', { name: 'Write a reply' }).click()
  await field(owner, 'Reply').fill('Thank you for this.')
  await owner.getByRole('button', { name: 'Post reply' }).click()
  await expect(owner.getByRole('heading', { name: '1 reply' })).toBeVisible()
  await expect(owner.getByText('Your reply is up.')).toBeVisible()

  // Another member reports the reply, and may not delete it.
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const other = await context.newPage()
  await fromNewAddress(other)
  const otherName = await signUp(other)
  await other.goto(owner.url())
  const reply = other.getByRole('listitem').filter({ hasText: 'Thank you for this.' })
  await expect(reply.getByRole('button', { name: /^(Delete|Hide)/ })).toHaveCount(0)
  await expectAccessible(other)
  await noSideScroll(other)
  other.once('dialog', (d) => d.accept())
  await reply.getByRole('button', { name: /^Report/ }).click()
  await expect(reply.getByText('Thank you. We’ll take a look.')).toBeVisible()
  await other.getByRole('button', { name: 'Write a reply' }).click()
  await field(other, 'Reply').fill('A first reply waits.')
  await other.getByRole('button', { name: 'Post reply' }).click()
  await expect(other.getByText('Your first reply is checked before it appears.')).toBeVisible()
  await expect(other.getByRole('heading', { name: '1 reply' })).toBeVisible()
  await context.close()

  await owner.goto('/owner')
  const reported = owner
    .getByRole('region', { name: 'Reported on the question board' })
    .getByRole('listitem')
    .filter({ hasText: title })
  await expect(reported).toContainText('reported by 1 member')
  await expect(owner.getByRole('listitem').filter({ hasText: otherName }).first()).toContainText(
    'A first reply waits.',
  )
  await reported.getByRole('button', { name: 'Keep it' }).click()
  await expect(reported).toHaveCount(0)

  // The writer's next post appears at once, and the owner takes the first off the board.
  await page.goto('/questions?write=1')
  await expect(page.getByText('Your first one is checked')).toHaveCount(0)
  await field(page, 'Your question').fill(`Another by ${name}?`)
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await expect(page.getByRole('heading', { name: `Another by ${name}?`, level: 2 })).toBeVisible()
  await owner.goto('/questions')
  await owner.getByRole('link', { name: title }).click()
  owner.once('dialog', (d) => d.accept())
  await owner.getByRole('button', { name: `Hide the post by ${name}` }).click()
  await expect(owner.getByRole('link', { name: `Another by ${name}?` })).toBeVisible()
  await expect(owner.getByRole('link', { name: title })).toHaveCount(0)
  await page.goto('/questions?mine=1')
  await expect(page.getByRole('listitem').filter({ hasText: title })).toContainText('Not shown')
  await owner.context().close()
})

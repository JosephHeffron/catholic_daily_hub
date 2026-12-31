import { expect, test, type Page } from '@playwright/test'
import data from '@/data/times/cincinnati.json'
import type { TimesChurch } from '@/lib/parishes/timesTable'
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

const CHURCHES = data as TimesChurch[]
const LISTED = CHURCHES.find((c) => c.masses?.length === 2 && c.confessions?.length === 1)!
const NO_TIMES = CHURCHES.filter((c) => c.noTimes === 'blocked')
/** Computer and phone run at once, each with a church of its own. */
const churchFor = (project: string) => NO_TIMES[project === 'mobile' ? 0 : 1]

/** Opens the table, once it knows the day: until then the page isn't ready for choices. */
async function openTable(page: Page) {
  await page.goto('/parishes/times/ohio')
  await expect(page.getByRole('columnheader', { name: /\(today\)/ })).toBeAttached()
  await page.getByRole('combobox', { name: 'Region' }).selectOption('all')
}
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true })
const send = (page: Page) => page.getByRole('button', { name: 'Send', exact: true }).click()

for (const colorScheme of ['light', 'dark'] as const)
  test(`a visitor signs up on the page and corrects a church’s times (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    // Links made before each state had its own page name only the church.
    const state = colorScheme === 'light' ? 'state=ohio&' : ''
    await page.goto(`/contribute?${state}church=${LISTED.id}`)
    await page.getByRole('button', { name: 'Create an account' }).click()
    const name = newName()
    await field(page, 'Username').fill(name)
    await field(page, 'Email').fill(`${name}@example.com`)
    await field(page, 'Password').fill(PASSWORD)
    await page.getByRole('checkbox', { name: /13 or older/ }).check()
    await page.getByRole('button', { name: 'Create my account' }).click()

    // The church from the link is still chosen, with the times the table shows.
    await expect(page.getByRole('heading', { name: LISTED.name, level: 3 })).toBeVisible()
    await expect(field(page, 'Mass 1, day')).toHaveValue(LISTED.masses![0].day)
    await expect(field(page, 'Mass 2, time')).toHaveValue(/^\d\d:\d\d$/)
    await expect(field(page, 'Confession 1, starts')).toHaveValue(/^\d\d:\d\d$/)
    await send(page)
    await expect(page.getByText('These are the times we already show.')).toBeVisible()

    await page.getByRole('button', { name: 'Add a Mass' }).click()
    await expect(field(page, 'Mass 3, day')).toBeFocused()
    await send(page)
    await expect(page.getByText('Fill in the time on every line')).toBeVisible()
    await expect(field(page, 'Mass 3, time')).toBeFocused()
    await expectAccessible(page)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0)
    await field(page, 'Mass 3, time').fill('19:00')
    await page.getByLabel('Where did you read these times?').fill('masstimes.org/x')
    await send(page)
    await expect(page.getByText('We can’t use times from that directory.')).toBeVisible()
    await page.getByLabel('Where did you read these times?').fill(LISTED.website)
    await send(page)
    await expect(page.getByRole('heading', { name: 'Thank you' })).toBeFocused()
    const item = page.getByRole('listitem').filter({ hasText: `Times for ${LISTED.name}` })
    await expect(item).toContainText('Waiting to be checked')
    await expectAccessible(page)
  })

test('approved times show in the table, and can be taken down', async ({ page, browser }, info) => {
  test.skip(!canBeOwner, 'needs OWNER_USERNAME and Redis')
  test.setTimeout(60_000)
  const church = churchFor(info.project.name)
  const label = `${church.name}, ${church.town}`
  await signUp(page)

  // From the list of churches without times.
  await openTable(page)
  await page.getByRole('link', { name: `Send its times for ${label}` }).click()
  await expect(page.getByRole('heading', { name: church.name, level: 3 })).toBeVisible()
  for (const [i, day, time] of [
    [1, 'Sunday', '03:07'],
    [2, 'Saturday', '17:00'],
  ] as const) {
    await page.getByRole('button', { name: 'Add a Mass' }).click()
    await field(page, `Mass ${i}, day`).selectOption(day)
    await field(page, `Mass ${i}, time`).fill(time)
  }
  await field(page, 'Mass 1, language or note').fill('Latin')
  await page.getByLabel('Where did you read these times?').fill('www.somewhere-else.org/bulletin')
  await send(page)
  await expect(page.getByRole('heading', { name: 'Thank you' })).toBeVisible()

  const owner = await signInAsOwner(browser)
  await owner.goto('/owner')
  const item = owner.getByRole('listitem').filter({
    has: owner.getByRole('heading', { name: `Times for ${label}`, exact: true }),
  })
  await expect(item).toContainText('Sunday 3:07 AM (Latin) · new')
  await expect(item).toContainText('This isn’t the parish’s own website')
  await expectAccessible(owner)
  await item.getByRole('button', { name: 'Approve and show' }).click()
  await expect(owner.getByRole('status').filter({ hasText: 'Approved: ' })).toContainText(label)

  await openTable(page)
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('all')
  const early = page
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: '3:07 AM' }) })
  const entry = early.getByRole('button', { name: church.name }).filter({ hasText: church.town })
  await expect(entry).toContainText('Latin')
  await expect(entry).toContainText('sent in by a visitor')
  await entry.click()
  await expect(page.getByRole('dialog')).toContainText('Sent in by a visitor on')
  await expect(page.getByRole('dialog')).toContainText('5:00 PM (Sunday vigil)')
  await page.goto('/contribute')
  await expect(page.getByText('Used on the site')).toBeVisible()

  owner.once('dialog', (d) => d.accept())
  await owner.getByRole('button', { name: `Take down the times for ${label}` }).click()
  await expect(owner.getByRole('button', { name: `the times for ${label}` })).toHaveCount(0)
  await owner.context().close()
})

test('a member adds a church that isn’t listed', async ({ page }) => {
  await signUp(page)
  await page.goto('/contribute')
  await expect(page.getByLabel('Which church?')).toHaveCount(0)
  await page.getByLabel('Which state?').selectOption('Ohio')
  await page.getByLabel('Which church?').fill('zzz')
  await expect(page.getByText('No church in our table matches.')).toBeVisible()
  await page.getByRole('button', { name: 'Add a church that isn’t listed' }).click()
  await field(page, 'Church’s name').fill('St. Nowhere')
  await send(page)
  await expect(page.getByText('Enter the town or neighborhood.')).toBeVisible()
  await expect(page.getByLabel('Town or neighborhood')).toBeFocused()
  await page.getByLabel('Town or neighborhood').fill('Troy')
  await page.getByLabel('Full address').fill('1 Main St, Troy, OH 45373')
  await page.getByLabel('Region').selectOption('Northwest')
  await page.getByLabel('Parish website').fill('www.stnowhere.org')
  await page.getByRole('button', { name: 'Add a confession time' }).click()
  await field(page, 'Confession 1, starts').fill('16:00')
  await page.getByLabel('Where did you read these times?').fill('www.stnowhere.org/times')
  await expectAccessible(page)
  await send(page)
  await expect(page.getByText('Times for St. Nowhere, Troy')).toBeVisible()
})

test('a page’s footer opens a correction with its address filled in', async ({ page }) => {
  await signUp(page)
  await page.goto('/confession')
  await page.getByRole('link', { name: 'Suggest a correction' }).click()
  await expect(page.getByLabel('Which page?')).toHaveValue('/confession')
  await send(page)
  await expect(page.getByText('Say what is wrong on the page.')).toBeVisible()
  await page.getByLabel('What is wrong?').fill('A word is missing.')
  await send(page)
  await expect(page.getByText('A correction to /confession')).toBeVisible()
})

test('the table still shows its own times when the sent-in ones can’t be had', async ({ page }) => {
  await page.route('**/api/parishes/times', (route) => route.abort())
  await openTable(page)
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('all')
  await expect(page.getByRole('button', { name: LISTED.name }).first()).toBeAttached()
})

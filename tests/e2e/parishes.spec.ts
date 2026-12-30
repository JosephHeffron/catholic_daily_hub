import { test, expect, type Page } from '@playwright/test'
import { openMainNav } from './nav'
import AxeBuilder from '@axe-core/playwright'

// The parish APIs are mocked: CI must not depend on OpenStreetMap, parish sites or the Claude API.
// page.route can't see requests a service worker makes, and the production build registers one.
test.use({ serviceWorkers: 'block' })

const parish = {
  id: 'way-202',
  name: 'St. Example Church',
  aka: ['Old St. Example'],
  lat: 40.75,
  lon: -73.99,
  address: '1 Main Street, Springfield, NY 10001',
  website: 'https://stexample.test/',
  phone: '+1 555 0100',
  distanceMiles: 0.4,
}

const details = {
  parish,
  status: 'ok',
  schedule: {
    masses: [
      { day: 'Sunday', time: '08:00', vigil: false },
      { day: 'Sunday', time: '13:00', vigil: false, language: 'Spanish' },
      { day: 'Monday', time: '07:00', vigil: false },
      { day: 'Saturday', time: '17:00', vigil: true },
    ],
    confessions: [{ day: 'Saturday', start: '15:30', end: '16:30' }],
    confessionNote: 'Or by appointment',
    holyDayMasses: [{ time: '19:00' }],
    confidence: 'high',
  },
  sources: ['https://stexample.test/mass-times'],
  bulletinUrl: 'https://bulletins.example.org/st-example.pdf',
  news: [
    {
      title: 'Christmas Mass schedule',
      link: 'https://stexample.test/news/christmas',
      source: 'St. Example Church',
    },
  ],
  checkedAt: '2026-12-17T12:00:00.000Z',
  holyDays: [
    { date: '2026-12-25', name: 'The Nativity of the Lord (Christmas)', obligation: true },
  ],
}

const center = { lat: 40.75, lon: -73.99, label: 'Springfield, NY' }

/** The search route's stream: what was found so far, then the final list. */
function ndjson(radiusMiles: number, parishes: unknown[], partialFirst = parishes.slice(0, 1)) {
  return [
    { type: 'progress', center, radiusMiles, parishes: partialFirst },
    { type: 'done', center, radiusMiles, parishes },
  ]
    .map((e) => JSON.stringify(e))
    .join('\n')
}

async function mockApis(page: Page) {
  await page.route('**/api/parishes/search', async (route) => {
    const body = route.request().postDataJSON() as { q?: string; radius: number }
    if (body.q === 'nowhere')
      return route.fulfill({ status: 404, json: { error: 'We couldn\'t find "nowhere".' } })
    await route.fulfill({
      contentType: 'application/x-ndjson',
      body: ndjson(body.radius, [parish]),
    })
  })
  await page.route('**/api/parishes/way-202', (route) => route.fulfill({ json: details }))
}

test('search by ZIP, read the times and save a parish', async ({ page }) => {
  await mockApis(page)
  await page.goto('/parishes')
  await expect(page.getByRole('heading', { name: 'Find a Parish' })).toBeVisible()

  await page.getByLabel('ZIP code or city').fill('10001')
  await page.getByLabel('Within').selectOption('25')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(
    page.getByRole('status').filter({ hasText: '1 church within 25 miles of Springfield, NY' }),
  ).toBeVisible()

  const card = page.getByRole('article').filter({ hasText: 'St. Example Church' })
  await expect(card.getByText('Also known as Old St. Example')).toBeVisible()
  await card.getByRole('button', { name: 'Mass & confession times' }).click()
  await expect(card.getByText('Saturday (vigil)')).toBeVisible()
  await expect(card.getByText('5:00 PM', { exact: true })).toBeVisible()
  await expect(card.getByText('8:00 AM, 1:00 PM (Spanish)')).toBeVisible()
  await expect(card.getByText('3:30 PM–4:30 PM')).toBeVisible()
  await expect(card.getByRole('link', { name: 'How to go to Confession' })).toHaveAttribute(
    'href',
    '/confession',
  )
  await expect(card.getByRole('link', { name: 'Christmas Mass schedule' })).toBeVisible()
  await expect(card.getByRole('link', { name: 'Latest bulletin' })).toBeVisible()

  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([])

  await card.getByRole('button', { name: 'Set as my parish' }).click()
  await page.reload()
  const mine = page.getByRole('region', { name: 'My parish' })
  await expect(mine.getByRole('heading', { name: 'St. Example Church' })).toBeVisible()
  await expect(mine.getByText('Saturday (vigil)')).toBeVisible()
  await mine.getByRole('button', { name: /My parish \(remove\)/ }).click()
  await expect(page.getByRole('region', { name: 'My parish' })).toHaveCount(0)
})

test('shows results in pages of 20', async ({ page }) => {
  const many = Array.from({ length: 25 }, (_, i) => ({
    ...parish,
    id: `node-${i + 1}`,
    name: `Church number ${i + 1}`,
    aka: undefined,
    distanceMiles: i + 1,
  }))
  await page.route('**/api/parishes/search', (route) =>
    route.fulfill({
      contentType: 'application/x-ndjson',
      body: ndjson(25, many, many.slice(0, 12)),
    }),
  )
  await page.goto('/parishes')
  await page.getByLabel('ZIP code or city').fill('10001')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(
    page.getByRole('status').filter({ hasText: '25 churches within 25 miles' }),
  ).toBeVisible()
  const results = page.getByRole('region', { name: 'Search results' })
  await expect(results.getByRole('article')).toHaveCount(20)
  await expect(results.getByText('Showing 1–20 of 25')).toBeVisible()
  // Whole-mile distances keep the decimal, like the rest.
  await expect(results.getByText('2.0 mi', { exact: true })).toBeVisible()
  const pages = page.getByRole('navigation', { name: 'Result pages' })
  await expect(pages.getByRole('button', { name: 'Previous' })).toBeDisabled()
  await pages.getByRole('button', { name: 'Next 5' }).click()
  await expect(results.getByRole('article')).toHaveCount(5)
  await expect(results.getByText('Showing 21–25 of 25')).toBeVisible()
  await expect(results.getByRole('heading', { name: 'Church number 21' })).toBeVisible()
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([])
  await pages.getByRole('button', { name: 'Previous' }).click()
  await expect(results.getByRole('heading', { name: 'Church number 1', exact: true })).toBeVisible()
})

test('filters the results by name and sorts them', async ({ page }) => {
  const names = ['St. Monica', 'Holy Name', 'Saint Peter in Chains', 'Sts. Peter and Paul']
  const churches = names.map((name, i) => ({
    ...parish,
    id: `node-${i + 1}`,
    name,
    aka: undefined,
    distanceMiles: i + 1,
  }))
  await page.route('**/api/parishes/search', (route) =>
    route.fulfill({ contentType: 'application/x-ndjson', body: ndjson(25, churches, churches) }),
  )
  await page.goto('/parishes')
  await page.getByLabel('ZIP code or city').fill('10001')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  const results = page.getByRole('region', { name: 'Search results' })
  await expect(results.getByRole('article')).toHaveCount(4)
  await results.getByLabel('Filter by name').fill('st peter')
  await expect(results.getByRole('heading', { level: 4 })).toHaveText([
    'Saint Peter in Chains',
    'Sts. Peter and Paul',
  ])
  await expect(results.getByText('Showing 1–2 of 2 matching (4 in all)')).toBeVisible()
  await results.getByLabel('Filter by name').fill('')
  await results.getByLabel('Sort by').selectOption('name')
  await expect(results.getByRole('heading', { level: 4 })).toHaveText([
    'Holy Name',
    'St. Monica',
    'Saint Peter in Chains',
    'Sts. Peter and Paul',
  ])
  await results.getByLabel('Filter by name').fill('cross')
  await expect(results.getByText('No church has “cross” in its name.')).toBeVisible()
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([])
})

test('marks times found by pattern matching and links to a Mass-times directory', async ({
  page,
}) => {
  await mockApis(page)
  await page.route('**/api/parishes/way-202', (route) =>
    route.fulfill({
      json: {
        ...details,
        method: 'rules',
        schedule: { ...details.schedule, confidence: 'medium' },
      },
    }),
  )
  await page.goto('/parishes')
  await page.getByLabel('ZIP code or city').fill('10001')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  const card = page.getByRole('article').filter({ hasText: 'St. Example Church' })
  await expect(card.getByRole('link', { name: 'Search MassTimes.org' })).toHaveAttribute(
    'href',
    'https://masstimes.org/',
  )
  await expect(
    card.getByRole('link', { name: 'Correct this church on OpenStreetMap' }),
  ).toHaveAttribute('href', 'https://www.openstreetmap.org/way/202')
  await card.getByRole('button', { name: 'Mass & confession times' }).click()
  await expect(card.getByText(/picked out of the website by simple pattern matching/)).toBeVisible()
  await expect(card.getByText(/^Found automatically on/)).toBeVisible()
  await expect(card.getByText('Saturday (vigil)')).toBeVisible()
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([])
})

// The church as the finder gives it when its times are in our own table.
const byHand = {
  ...details,
  method: 'hand',
  schedule: { ...details.schedule, holyDayMasses: [] },
  ours: { checked: '2026-12-15', note: 'Mass is in the school gym for now.' },
  sources: ['https://stexample.test/mass-times', 'https://stexample.test/confession'],
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} mode`, () => {
    test.use({ colorScheme })

    test('shows the times read by hand, with where they are from and when', async ({ page }) => {
      await mockApis(page)
      // OpenStreetMap lists no website for it, but we know it.
      await page.route('**/api/parishes/search', (route) =>
        route.fulfill({
          contentType: 'application/x-ndjson',
          body: ndjson(10, [{ ...parish, website: undefined }]),
        }),
      )
      await page.route('**/api/parishes/way-202', (route) => route.fulfill({ json: byHand }))
      await page.clock.install({ time: new Date(2026, 11, 19, 14, 0) })
      await page.goto('/parishes')
      await page.getByLabel('ZIP code or city').fill('10001')
      await page.getByRole('button', { name: 'Search', exact: true }).click()
      const card = page.getByRole('article').filter({ hasText: 'St. Example Church' })
      await expect(card.getByRole('link', { name: 'Parish website' })).toHaveCount(0)
      await card.getByRole('button', { name: 'Mass & confession times' }).click()
      await expect(card.getByText(/^Read by hand on Tue, Dec 15, 2026, from/)).toBeVisible()
      await expect(card.getByText('Mass is in the school gym for now.')).toBeVisible()
      await expect(card.getByRole('link', { name: 'the parish’s website' })).toHaveAttribute(
        'href',
        'https://stexample.test/mass-times',
      )
      await expect(card.getByRole('link', { name: 'Parish website' })).toHaveAttribute(
        'href',
        'https://stexample.test/',
      )
      await expect(card.getByText('Saturday (vigil)')).toBeVisible()
      await expect(card.getByText(/pattern matching|automatically|six months/)).toHaveCount(0)
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([])
    })
  })
}

test('shows a message for a place that cannot be found', async ({ page }) => {
  await mockApis(page)
  await page.goto('/parishes')
  await page.getByLabel('ZIP code or city').fill('nowhere')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'We couldn\'t find "nowhere".' }),
  ).toBeVisible()
})

test('the main navigation links to the parish finder', async ({ page }) => {
  await page.goto('/')
  await (await openMainNav(page)).getByRole('link', { name: 'Find a Parish' }).click()
  await expect(page).toHaveURL(/\/parishes$/)
})

// My Parish card on Today: the saved parish comes from localStorage, the times from the
// mocked details, and "next" is worked out on a fixed clock (Saturday, December 19, 2026, 2 PM).
async function saveParish(page: Page) {
  const saved = { ...parish } as Partial<typeof parish>
  delete saved.distanceMiles
  await page.addInitScript((p) => localStorage.setItem('myParish', p), JSON.stringify(saved))
}

test('Today shows the next Mass, confession and holy day at my parish', async ({ page }) => {
  await saveParish(page)
  await mockApis(page)
  await page.clock.install({ time: new Date(2026, 11, 19, 14, 0) })
  await page.goto('/')
  const card = page.getByRole('region', { name: 'My Parish' })
  await expect(card.getByText('St. Example Church')).toBeVisible()
  const next = (label: string) =>
    card.locator('dt', { hasText: label }).locator('xpath=following-sibling::dd[1]')
  await expect(next('Next Mass')).toHaveText('Today, 5:00 PM (vigil)')
  await expect(next('Confession')).toHaveText('Today, 3:30 PM–4:30 PM')
  await expect(next('Holy day')).toContainText('Nativity of the Lord (Christmas), Fri, Dec 25')
  await expect(next('Holy day')).toContainText('Masses: 7:00 PM')
  await expect(card.getByRole('link', { name: 'Parish website' })).toHaveAttribute(
    'href',
    'https://stexample.test/',
  )
  await expect(card.getByText(/pattern matching/)).toHaveCount(0)

  // An hour and three quarters later confession is going on and the vigil is still next.
  await page.clock.runFor(105 * 60_000)
  await expect(next('Confession')).toHaveText('Now, until 4:30 PM')

  const { violations } = await new AxeBuilder({ page })
    .include('[aria-labelledby="my-parish-card"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([])
})

test('the My Parish card warns about times found by pattern matching', async ({ page }) => {
  await saveParish(page)
  await page.route('**/api/parishes/way-202', (route) =>
    route.fulfill({ json: { ...details, method: 'rules' } }),
  )
  await page.clock.install({ time: new Date(2026, 11, 20, 9, 0) })
  await page.goto('/')
  const card = page.getByRole('region', { name: 'My Parish' })
  await expect(card.getByText(/picked out of the website by simple pattern matching/)).toBeVisible()
  await expect(
    card.locator('dt', { hasText: 'Next Mass' }).locator('xpath=following-sibling::dd[1]'),
  ).toHaveText('Today, 1:00 PM (Spanish)')
})

test('the My Parish card says when the times read by hand are old or from a directory', async ({
  page,
}) => {
  await saveParish(page)
  await page.route('**/api/parishes/way-202', (route) =>
    route.fulfill({
      json: {
        ...byHand,
        ours: { checked: '2026-05-01', directory: 'Diocese of Example’s 2026 directory' },
      },
    }),
  )
  await page.clock.install({ time: new Date(2026, 11, 20, 9, 0) })
  await page.goto('/')
  const card = page.getByRole('region', { name: 'My Parish' })
  await expect(
    card.locator('dt', { hasText: 'Next Mass' }).locator('xpath=following-sibling::dd[1]'),
  ).toHaveText('Today, 1:00 PM (Spanish)')
  await expect(card.getByText(/^Read by hand on Fri, May 1, 2026, from/)).toBeVisible()
  await expect(
    card.getByRole('link', { name: /Diocese of Example’s 2026 directory/ }),
  ).toBeVisible()
  await expect(card.getByText(/more than six months ago/)).toBeVisible()
  await expect(card.getByText(/pattern matching/)).toHaveCount(0)
})

test('without a saved parish, Today links to the parish finder', async ({ page }) => {
  await page.goto('/')
  const card = page.getByRole('region', { name: 'My Parish' })
  await card.getByRole('link', { name: 'Find your parish' }).click()
  await expect(page).toHaveURL(/\/parishes$/)
})

// Reminders card: a stand-in Notification records what would be shown, and the clock is fixed.
async function fakeNotifications(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __shown: string[]; Notification: unknown }
    w.__shown = []
    class FakeNotification {
      static permission: NotificationPermission = 'default'
      static async requestPermission() {
        FakeNotification.permission = 'granted'
        return 'granted' as const
      }
      constructor(title: string, opts?: { body?: string }) {
        w.__shown.push(`${title} | ${opts?.body ?? ''}`)
      }
    }
    // A reminder saved earlier implies permission was granted then.
    if (localStorage.getItem('reminders')) FakeNotification.permission = 'granted'
    w.Notification = FakeNotification
  })
}
const shown = (page: Page) =>
  page.evaluate(() => (window as unknown as { __shown: string[] }).__shown)

test('reminds me the evening before a holy day of obligation', async ({ page }) => {
  await fakeNotifications(page)
  await page.clock.install({ time: new Date(2026, 11, 24, 18, 58) })
  await page.goto('/')
  const card = page.getByRole('region', { name: 'Reminders' })
  await expect(
    card.getByText('Next: Thu, Dec 24, for Nativity of the Lord (Christmas)'),
  ).toBeVisible()
  await card.getByLabel(/The evening before a holy day of obligation/).check()
  await expect(card.getByLabel(/The evening before a holy day of obligation/)).toBeChecked()
  await page.clock.runFor(3 * 60_000)
  expect(await shown(page)).toEqual([
    'Tomorrow is a holy day of obligation | The Nativity of the Lord (Christmas)',
  ])
  await expect(card.getByRole('link', { name: 'Save your parish' })).toBeVisible()

  const { violations } = await new AxeBuilder({ page })
    .include('[aria-labelledby="reminders"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([])
})

test('reminds me an hour before the Sunday Mass I choose at my parish', async ({ page }) => {
  await saveParish(page)
  await mockApis(page)
  await fakeNotifications(page)
  await page.clock.install({ time: new Date(2026, 11, 20, 6, 58) })
  await page.goto('/')
  const card = page.getByRole('region', { name: 'Reminders' })
  // A Mass's language is in its label.
  await expect(card.getByLabel('Which Mass')).toContainText('Sunday 1:00 PM (Spanish)')
  await card.getByLabel('Which Mass').selectOption({ label: 'Sunday 8:00 AM' })
  await card.getByLabel('An hour before Sunday Mass at St. Example Church').check()
  await page.clock.runFor(3 * 60_000)
  expect(await shown(page)).toEqual(['Mass in an hour | St. Example Church, 8:00 AM'])

  await page.reload()
  await expect(card.getByLabel('An hour before Sunday Mass at St. Example Church')).toBeChecked()
  await expect(card.getByLabel('Which Mass')).toHaveValue('Sunday|08:00|false')
})

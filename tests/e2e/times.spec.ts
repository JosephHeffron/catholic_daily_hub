import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { wideNav } from './nav'

/** Opens a state's page, and waits until it knows the day: only then does it take choices. */
async function openState(page: Page, state: string) {
  await page.goto(`/parishes/times/${state}`)
  await expect(page.getByRole('columnheader', { name: /\(today\)/ })).toBeAttached()
}

// The service worker's own requests can't be answered by a test.
test.use({ serviceWorkers: 'block' })

// A fixed Sunday, so "today" is known.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-10T12:00:00-05:00'))
  // Our own times only: tests/e2e/contribute.spec.ts adds some at the same moment.
  await page.route('**/api/parishes/times', (r) => r.fulfill({ json: { churches: [] } }))
  await openState(page, 'ohio')
})

test('lists the states, and opens one', async ({ page }) => {
  await page.goto('/parishes')
  await page.getByRole('link', { name: 'Mass & confession times table' }).click()
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toHaveText('Mass and Confession Times')
  await expect(page.getByRole('heading', { level: 3 })).toHaveText([
    'Ohio',
    'Indiana',
    'Kentucky',
    'West Virginia',
    'Michigan',
    'Pennsylvania',
    'Illinois',
    'Wisconsin',
    'Minnesota',
    'Iowa',
    'Missouri',
    'Maryland',
    'Washington, DC',
    'Delaware',
    'New York',
  ])
  await expect(page.getByRole('listitem').filter({ hasText: 'Kentucky' })).toContainText(
    '300 churches, 218 with Mass times',
  )
  // Everyone else is sent to the parish finder.
  await expect(page.getByText('More states are on the way.')).toBeVisible()
  await page.getByRole('link', { name: 'Kentucky', exact: true }).click()
  await expect(title).toHaveText('Mass and Confession Times in Kentucky')
  await expect(page.getByRole('combobox', { name: 'Region' }).locator('optgroup')).toHaveCount(4)
  await page.getByRole('link', { name: 'Other states' }).click()
  await expect(title).toHaveText('Mass and Confession Times')
  expect((await page.request.get('/parishes/times/nowhere')).status()).toBe(404)
  expect((await page.request.get('/api/parishes/times/nowhere')).status()).toBe(404)
})

test('shows a row for each time and a column for each day, or today on a phone', async ({
  page,
}) => {
  const table = page.getByRole('table')
  const phone = (page.viewportSize()?.width ?? 0) < 768
  await expect(table.getByRole('columnheader')).toHaveCount(phone ? 2 : 8)
  await expect(table.getByRole('columnheader', { name: 'Sunday (today)' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('all')
  await expect(table.getByRole('columnheader')).toHaveCount(8)
  const noon = table.getByRole('row').filter({
    has: page.getByRole('rowheader', { name: '12:10 PM', exact: true }),
  })
  await expect(noon.getByRole('button', { name: /St\. Rose of Lima/ })).toHaveCount(4)
  // The page itself never scrolls sideways; only the table does.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})

test('switches to confessions with the keyboard, and filters by day and name', async ({ page }) => {
  const table = page.getByRole('table')
  await page.getByRole('radio', { name: 'Mass' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('radio', { name: 'Confession' })).toBeChecked()
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Tuesday')
  await expect(table.getByRole('columnheader')).toHaveText(['Starts', 'Tuesday'])
  await page.getByLabel('Church or town').fill('hyde park')
  await expect(table.getByRole('row')).toHaveCount(2)
  await expect(table.getByRole('row').nth(1)).toContainText('6:05 PM')
  await expect(table.getByRole('row').nth(1)).toContainText('to 6:50 PM')
  await expect(page.getByRole('status')).toHaveText('Confession times at 1 church, Tuesday shown.')
  await page.getByLabel('Church or town').fill('nowhere')
  await expect(page.getByText('No confession times to show for these choices.')).toBeVisible()
})

test('opens a church with its week, source and date, and closes it', async ({ page }) => {
  const opener = page.getByRole('button', { name: /Old St\. Mary’s/ }).first()
  await opener.click()
  const dialog = page.getByRole('dialog', { name: 'Old St. Mary’s' })
  await expect(dialog).toContainText('Checked Thu, Dec 24, 2026')
  await expect(dialog).not.toContainText('out of date')
  await expect(dialog.getByRole('link', { name: 'Where these times are from' })).toHaveAttribute(
    'href',
    'https://www.oldstmarys.org/',
  )
  const { violations } = await new AxeBuilder({ page }).include('dialog').analyze()
  expect(violations.map((v) => v.id)).toEqual([])
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(opener).toBeFocused()
})

test('lists the churches without times, with their websites', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Churches without times here' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Good Shepherd', exact: true })).toHaveAttribute(
    'href',
    'http://www.good-shepherd.org/',
  )
})

test('starts on the South region, and shows another or all of them', async ({ page }) => {
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  const table = page.getByRole('table')
  await expect(region).toHaveValue('South')
  await expect(status).toContainText('27 churches')
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Sunday')
  await expect(table.getByRole('button', { name: /St\. Susanna/ })).toHaveCount(0)
  await region.selectOption('Central')
  await expect(status).toContainText('10 churches')
  await expect(table.getByRole('button', { name: /St\. Susanna/ })).toHaveCount(4)
  await expect(page.getByRole('link', { name: 'St. Julie Billiart', exact: true })).toBeVisible()
  await region.selectOption('Southeast')
  await expect(status).toContainText('18 churches')
  await expect(page.getByText('for others we found no weekly schedule')).toHaveCount(0)
  await region.selectOption('Southwest')
  await expect(status).toContainText('9 churches')
  await expect(page.getByText('for others we found no weekly schedule')).toBeVisible()
  await expect(page.getByRole('link', { name: 'St. Lawrence', exact: true })).toBeVisible()
  await region.selectOption('Northeast')
  await expect(status).toContainText('39 churches')
  await region.selectOption('Northwest')
  await expect(status).toContainText('36 churches')
  await region.selectOption('all')
  await expect(status).toContainText('536 churches')
})

test('groups the regions by diocese, and shows Northern Kentucky', async ({ page }) => {
  await openState(page, 'kentucky')
  const region = page.getByRole('combobox', { name: 'Region' })
  await expect(region.locator('optgroup')).toHaveCount(4)
  await expect(
    region.locator('optgroup[label="Diocese of Covington"] option', {
      hasText: 'Northern Kentucky',
    }),
  ).toHaveCount(1)
  await region.selectOption('Northern Kentucky')
  await expect(page.getByRole('status')).toContainText('55 churches')
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Sunday')
  await expect(page.getByRole('button', { name: /Cathedral Basilica/ }).first()).toBeVisible()
  // Times from the diocese's directory are marked, in the table and in the church's details.
  const savior = page.getByRole('button', { name: /Our Savior/ })
  await expect(savior).toContainText('from the diocese’s directory')
  await savior.click()
  const dialog = page.getByRole('dialog', { name: 'Our Savior' })
  await expect(dialog).toContainText('come from the Diocese of Covington’s 2027 directory')
  await expect(dialog.getByRole('link', { name: 'Where these times are from' })).toHaveAttribute(
    'href',
    'https://covdio.org/diocesan-directory/',
  )
  // It has no website of its own, so there is no link that says so.
  await expect(dialog.getByRole('link', { name: 'Parish website' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.locator('label', { hasText: /^Confession$/ }).click()
  await expect(page.getByText('no working website of their own')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Our Savior', exact: true })).toHaveAttribute(
    'href',
    'https://covdio.org/diocesan-directory/',
  )
  await page.locator('label', { hasText: /^Mass$/ }).click()
  await page.getByText('What each region covers').click()
  await expect(page.getByText('Covington, Newport, Florence, Maysville')).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows Southeast Indiana, and where a parish meets while its church is restored', async ({
  page,
}) => {
  await openState(page, 'indiana')
  const region = page.getByRole('combobox', { name: 'Region' })
  await expect(
    region.locator('optgroup[label="Archdiocese of Indianapolis"] option', {
      hasText: 'Southeast Indiana',
    }),
  ).toHaveCount(1)
  await region.selectOption('Southeast Indiana')
  await expect(page.getByRole('status')).toContainText('19 churches')
  await expect(page.getByRole('link', { name: 'St. Louis', exact: true })).toHaveAttribute(
    'href',
    'https://stlouis-batesville.org/',
  )
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Saturday')
  await expect(page.getByRole('button', { name: /Aurora, IN/ })).toHaveCount(1)
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Tuesday')
  await page.getByRole('button', { name: /St\. Lawrence/ }).click()
  await expect(page.getByRole('dialog', { name: 'St. Lawrence' })).toContainText(
    'Saturday 5:30 PM Mass is at St. Mary of the Immaculate Conception, Aurora',
  )
  const { violations } = await new AxeBuilder({ page }).include('dialog').analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows Columbus, and links to the diocese for a church with no website', async ({ page }) => {
  const region = page.getByRole('combobox', { name: 'Region' })
  await expect(region.locator('optgroup[label="Diocese of Columbus"] option')).toHaveText([
    'Columbus',
    'North of Columbus',
    'East of Columbus',
    'South of Columbus',
  ])
  await region.selectOption('Columbus')
  await expect(page.getByRole('status')).toContainText('33 churches')
  await expect(page.getByRole('link', { name: 'St. Dominic', exact: true })).toHaveAttribute(
    'href',
    'https://stdominic-church.org/',
  )
  await expect(page.getByText('no working website of their own')).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'St. Stephen the Martyr', exact: true }),
  ).toHaveAttribute('href', 'https://columbuscatholic.org/find-a-parish/')
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Sunday')
  await expect(page.getByRole('button', { name: /St\. Joseph Cathedral/ })).toHaveCount(3)
  await page
    .getByRole('button', { name: /St\. Augustine & Gabriel/ })
    .first()
    .click()
  await expect(page.getByRole('dialog', { name: 'St. Augustine & Gabriel' })).toContainText(
    'These Sunday times start on January 3, 2027.',
  )
  const { violations } = await new AxeBuilder({ page }).include('dialog').analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows the regions around Columbus, and where Mass is while a church is closed', async ({
  page,
}) => {
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await region.selectOption('East of Columbus')
  await expect(status).toContainText('5 churches')
  await expect(page.getByRole('link', { name: 'St. Bernadette', exact: true })).toHaveAttribute(
    'href',
    'https://stbernadetteparish.net/',
  )
  await region.selectOption('South of Columbus')
  await expect(status).toContainText('7 churches')
  await region.selectOption('North of Columbus')
  await expect(status).toContainText('9 churches')
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Sunday')
  const mount = page.getByRole('button', { name: /St\. Vincent de Paul/ })
  await expect(mount).toHaveCount(2)
  await mount.first().click()
  await expect(page.getByRole('dialog', { name: 'St. Vincent de Paul' })).toContainText(
    'The church is closed for restoration after a fire.',
  )
  const { violations } = await new AxeBuilder({ page }).include('dialog').analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows the Diocese of Toledo, and a Mass that moves between two churches', async ({
  page,
}) => {
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(region.locator('optgroup[label="Diocese of Toledo"] option')).toHaveText([
    'Toledo',
    'West of Toledo',
    'Lima and Findlay',
    'Sandusky and Mansfield',
  ])
  await region.selectOption('Toledo')
  await expect(status).toContainText('37 churches')
  await expect(
    page.getByRole('link', { name: 'St. Francis de Sales Chapel', exact: true }),
  ).toHaveAttribute('href', 'https://toledodiocese.org/find-a-parish')
  await region.selectOption('Lima and Findlay')
  await expect(status).toContainText('15 churches')
  await region.selectOption('Sandusky and Mansfield')
  await expect(status).toContainText('30 churches')
  await region.selectOption('West of Toledo')
  await expect(status).toContainText('17 churches')
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Saturday')
  await expect(page.getByRole('button', { name: /Hicksville/ })).toContainText('odd months')
  await expect(page.getByRole('button', { name: /Edgerton/ })).toContainText('even months')
  await page.getByRole('button', { name: /St\. Mary.*Holy Cross Catholic School/ }).click()
  await expect(page.getByRole('dialog', { name: 'St. Mary' })).toContainText(
    'its weekend Masses in the chapel of Holy Cross Catholic School',
  )
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows Cleveland and its suburbs, with the language of each Mass', async ({ page }) => {
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(region.locator('optgroup[label="Diocese of Cleveland"] option')).toHaveText([
    'Cleveland',
    'Cleveland’s eastern suburbs',
    'Cleveland’s western suburbs',
    'Cleveland’s southern suburbs',
    'Akron',
    'Lorain and Elyria',
    'Mentor and Chardon',
    'Medina and Wooster',
  ])
  await region.selectOption('Cleveland’s eastern suburbs')
  await expect(status).toContainText('11 churches')
  await region.selectOption('Cleveland’s southern suburbs')
  await expect(status).toContainText('12 churches')
  await region.selectOption('Cleveland’s western suburbs')
  await expect(status).toContainText('16 churches')
  await region.selectOption('Cleveland')
  await expect(status).toContainText('34 churches')
  // The diocese's own page for a church with no website of its own.
  await expect(page.getByRole('link', { name: 'St. Barbara', exact: true })).toHaveAttribute(
    'href',
    'https://www.dioceseofcleveland.org/directories/parish-directory/st-barbara',
  )
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Sunday')
  await expect(
    page.getByRole('button', { name: /St\. Stanislaus/ }).filter({ hasText: 'Polish' }),
  ).toHaveCount(1)
  await expect(
    page.getByRole('button', { name: /St\. Casimir \(Lithuanian\)/ }).filter({
      hasText: 'Lithuanian',
    }),
  ).toHaveCount(2)
  await page.getByRole('button', { name: /St\. Elizabeth of Hungary Shrine/ }).click()
  await expect(page.getByRole('dialog', { name: 'St. Elizabeth of Hungary Shrine' })).toContainText(
    'Part of St. Emeric parish.',
  )
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows the rest of the Diocese of Cleveland, and whose website a time is from', async ({
  page,
}) => {
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await region.selectOption('Lorain and Elyria')
  await expect(status).toContainText('14 churches')
  await region.selectOption('Medina and Wooster')
  await expect(status).toContainText('12 churches')
  await region.selectOption('Mentor and Chardon')
  await expect(status).toContainText('15 churches')
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Sunday')
  await expect(
    page.getByRole('button', { name: /St\. Mary/ }).filter({ hasText: 'Spanish' }),
  ).toHaveCount(2)
  await region.selectOption('Akron')
  await expect(status).toContainText('17 churches')
  // One whose website refuses automated visits, and one with none, are listed with a link.
  await expect(page.getByRole('link', { name: 'St. Bernard', exact: true })).toHaveAttribute(
    'href',
    'https://www.stbernardakron.org/',
  )
  await expect(
    page.getByRole('link', { name: 'St. John the Baptist', exact: true }),
  ).toHaveAttribute(
    'href',
    'https://www.dioceseofcleveland.org/directories/parish-directory/st-john-the-baptist-parish-akron',
  )
  await page
    .getByRole('button', { name: /Our Lady of Victory/ })
    .first()
    .click()
  await expect(page.getByRole('dialog', { name: 'Our Lady of Victory' })).toContainText(
    'From the website of St. Matthew, Akron, its partner parish.',
  )
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows the Diocese of Youngstown, and which times are from its directory', async ({
  page,
}) => {
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(region.locator('optgroup[label="Diocese of Youngstown"] option')).toHaveText([
    'Youngstown and Salem',
    'Warren and Ashtabula',
    'Canton and Kent',
  ])
  await region.selectOption('Warren and Ashtabula')
  await expect(status).toContainText('23 churches')
  await region.selectOption('Canton and Kent')
  await expect(status).toContainText('32 churches')
  await region.selectOption('Youngstown and Salem')
  await expect(status).toContainText('27 churches')
  // A church whose own website refuses automated visits, with times from the diocese's directory.
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Sunday')
  const dominic = page.getByRole('button', { name: /St\. Dominic/ })
  await expect(dominic).toHaveCount(3)
  await expect(dominic.filter({ hasText: 'Spanish' })).toHaveCount(1)
  await expect(dominic.first()).toContainText('from the diocese’s directory')
  await dominic.first().click()
  const dialog = page.getByRole('dialog', { name: 'St. Dominic' })
  await expect(dialog).toContainText('come from the Diocese of Youngstown’s online directory')
  await expect(dialog.getByRole('link', { name: 'Where these times are from' })).toHaveAttribute(
    'href',
    'https://doy.org/saint-dominic-parish-youngstown/',
  )
  await expect(dialog.getByRole('link', { name: 'Parish website' })).toHaveAttribute(
    'href',
    'https://saintdominic.org/',
  )
  await page.keyboard.press('Escape')
  // Most come from the parish's own website, and aren't marked.
  await expect(
    page.getByRole('button', { name: /St\. Columba Cathedral/ }).first(),
  ).not.toContainText('directory')
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows the Diocese of Steubenville, and a parish whose times are about to change', async ({
  page,
}) => {
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(region.locator('optgroup[label="Diocese of Steubenville"] option')).toHaveText([
    'Steubenville and Carrollton',
    'St. Clairsville and Cambridge',
    'Marietta and Athens',
  ])
  await region.selectOption('Steubenville and Carrollton')
  await expect(status).toContainText('14 churches')
  await region.selectOption('St. Clairsville and Cambridge')
  await expect(status).toContainText('7 churches')
  // One whose website refuses automated visits, and one with none, are listed with a link.
  await expect(page.getByRole('link', { name: 'St. Stephen', exact: true })).toHaveAttribute(
    'href',
    'http://nccchurches.org/',
  )
  await expect(page.getByRole('link', { name: 'St. Henry', exact: true })).toHaveAttribute(
    'href',
    'https://www.diosteub.org/parishfinder',
  )
  await region.selectOption('Marietta and Athens')
  await expect(status).toContainText('10 churches')
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Sunday')
  await page
    .getByRole('button', { name: /St\. Ann/ })
    .first()
    .click()
  await expect(page.getByRole('dialog', { name: 'St. Ann' })).toContainText(
    'New times from January 5, 2027.',
  )
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows Indiana, the time zone where it is not Eastern, and a yearbook’s times', async ({
  page,
}) => {
  await openState(page, 'indiana')
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(
    region.locator('optgroup[label="Diocese of Fort Wayne-South Bend"] option'),
  ).toHaveText(['Fort Wayne', 'Auburn and Huntington', 'South Bend and Elkhart'])
  await page.getByText('What each region covers').click()
  await expect(page.getByText(/^Gary and Hammond: .* in Central Time$/)).toBeVisible()
  for (const [name, count] of [
    ['Indianapolis', 23],
    ['Tell City', 4],
    ['Fort Wayne', 14],
    ['Gary and Hammond', 22],
    ['Evansville', 34],
  ] as const) {
    await region.selectOption(name)
    await expect(status).toContainText(`${count} churches`)
  }
  // Read from the diocese's yearbook, and the dialog says so.
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Sunday')
  await page
    .getByRole('button', { name: /St\. Wendel/ })
    .first()
    .click()
  await expect(page.getByRole('dialog', { name: 'St. Wendel' })).toContainText(
    'Diocese of Evansville’s 2026 yearbook',
  )
  await page.keyboard.press('Escape')
  // Nearly every website in this diocese refuses automated visits, so its churches are links.
  await region.selectOption('Lafayette and Muncie')
  await expect(status).toContainText('1 church')
  await expect(page.getByRole('link', { name: 'St. Boniface', exact: true })).toHaveAttribute(
    'href',
    'https://www.stboniface.org/',
  )
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows Kentucky, and a church in Tennessee that belongs to a Kentucky diocese', async ({
  page,
}) => {
  await openState(page, 'kentucky')
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(region.locator('optgroup[label="Diocese of Lexington"] option')).toHaveText([
    'Lexington and Frankfort',
    'Richmond and Somerset',
    'Ashland and Pikeville',
  ])
  await page.getByText('What each region covers').click()
  await expect(page.getByText(/^Paducah and Hopkinsville: .* in Central Time$/)).toBeVisible()
  for (const [name, count] of [
    ['Louisville', 21],
    ['South and west Louisville', 17],
    ['Bardstown and Lebanon', 9],
    ['Owensboro', 18],
    ['Richmond and Somerset', 20],
  ] as const) {
    await region.selectOption(name)
    await expect(status).toContainText(`${count} churches`)
  }
  // Its times come from the diocese's directory, and the dialog says so.
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Saturday')
  await page
    .getByRole('button', { name: /St\. Boniface.*Jellico, TN/ })
    .first()
    .click()
  await expect(page.getByRole('dialog', { name: 'St. Boniface' })).toContainText(
    'Diocese of Lexington’s directory of December 2026',
  )
  await page.keyboard.press('Escape')
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows West Virginia, and a Mass that keeps to part of the year', async ({ page }) => {
  await openState(page, 'west-virginia')
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(
    region.locator('optgroup[label="Diocese of Wheeling-Charleston"] option'),
  ).toHaveCount(6)
  for (const [name, count] of [
    ['Wheeling and Weirton', 18],
    ['Clarksburg and Morgantown', 22],
    ['Martinsburg and Keyser', 12],
    ['Parkersburg and New Martinsville', 14],
    ['Charleston and Huntington', 19],
    ['Beckley and Bluefield', 14],
  ] as const) {
    await region.selectOption(name)
    await expect(status).toContainText(`${count} churches`)
  }
  await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Saturday')
  await page
    .getByRole('button', { name: /St\. Bernard Chapel.*Snowshoe/ })
    .first()
    .click()
  const dialog = page.getByRole('dialog', { name: 'St. Bernard Chapel' })
  await expect(dialog).toContainText('November–April')
  await expect(dialog).toContainText('May–October')
  await page.keyboard.press('Escape')
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test.describe('near me', () => {
  /** Across the river from Cincinnati, which has a cathedral basilica of its own. */
  const COVINGTON = /Cathedral Basilica[^]*Covington/
  test.use({
    permissions: ['geolocation'],
    // Newtown, near St. John Fisher.
    geolocation: { latitude: 39.124, longitude: -84.36 },
  })
  test('narrows the table by distance and sends the location nowhere', async ({ page }) => {
    const status = page.getByRole('status')
    await expect(status).toContainText('27 churches')
    const sent: string[] = []
    page.on('request', (r) => {
      if (!r.isNavigationRequest()) sent.push(r.url() + (r.postData() ?? ''))
    })
    await page.getByRole('button', { name: 'Near me' }).click()
    await page.getByRole('combobox', { name: 'Within', exact: true }).selectOption('5')
    await expect(status).not.toContainText('27 churches')
    await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Sunday')
    await expect(page.getByRole('button', { name: /St\. John Fisher/ }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: /West Chester/ })).toHaveCount(0)
    expect(sent.filter((s) => s.includes('39.12') || s.includes('84.36'))).toEqual([])
    // Looking near a place covers every region.
    await page.getByRole('button', { name: 'Any distance' }).click()
    await expect(status).toContainText('536 churches')
  })

  test('reaches across the river', async ({ page, context }) => {
    // Downtown Cincinnati, a mile and a half from Covington's cathedral.
    await context.setGeolocation({ latitude: 39.1, longitude: -84.512 })
    await page.getByRole('button', { name: 'Near me' }).click()
    await page.getByRole('combobox', { name: 'Within', exact: true }).selectOption('5')
    await page.getByRole('combobox', { name: 'Day', exact: true }).selectOption('Sunday')
    await expect(page.getByRole('button', { name: COVINGTON }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: /Old St\. Mary’s/ }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: /Cynthiana/ })).toHaveCount(0)
    // Back to this state alone.
    await page.getByRole('button', { name: 'Any distance' }).click()
    await expect(page.getByRole('button', { name: COVINGTON })).toHaveCount(0)
  })

  test('says which churches it couldn’t load, and asks again', async ({ page, context }) => {
    await context.setGeolocation({ latitude: 39.1, longitude: -84.512 })
    await page.route('**/api/parishes/times/covington', (r) => r.abort())
    await page.getByRole('button', { name: 'Near me' }).click()
    await expect(
      page.getByText('couldn’t load the churches of the Diocese of Covington'),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: /Old St\. Mary’s/ }).first()).toBeVisible()
    await page.unroute('**/api/parishes/times/covington')
    await page.getByRole('button', { name: 'Any distance' }).click()
    await page.getByRole('button', { name: 'Near me' }).click()
    await expect(page.getByRole('button', { name: COVINGTON }).first()).toBeVisible()
    await expect(page.getByText('couldn’t load')).toHaveCount(0)
  })

  test('works before choosing a state', async ({ page, context }) => {
    await page.goto('/parishes/times')
    await context.setGeolocation({ latitude: 39.1, longitude: -84.512 })
    await page.getByRole('button', { name: 'Near me' }).click()
    await expect(page.getByRole('button', { name: COVINGTON }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: /Old St\. Mary’s/ }).first()).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Region' })).toHaveCount(0)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map((v) => v.id)).toEqual([])
    await page.getByRole('button', { name: 'Choose a state' }).click()
    await expect(page.getByRole('link', { name: 'Ohio', exact: true })).toBeVisible()
  })

  test('sends someone in a state without a table to the parish finder', async ({
    page,
    context,
  }) => {
    await page.goto('/parishes/times')
    // San Francisco
    await context.setGeolocation({ latitude: 37.77, longitude: -122.42 })
    await page.getByRole('button', { name: 'Near me' }).click()
    await expect(page.getByRole('status')).toContainText('We don’t have a table for your area yet.')
    await expect(page.getByRole('table')).toHaveCount(0)
    await expect(
      page.getByRole('status').getByRole('link', { name: 'Find a Parish' }),
    ).toBeVisible()
  })
})

test('says on Christmas Eve that parishes keep other times, and not in an ordinary week', async ({
  page,
}) => {
  await expect(page.getByRole('table')).toBeVisible()
  await expect(page.getByRole('note')).toHaveCount(0)
  await page.clock.setFixedTime(new Date('2026-12-24T12:00:00-05:00'))
  await page.reload()
  await expect(page.getByRole('note')).toContainText('Christmas season: parishes often keep')
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('underlines only Find a Parish in the menu', async ({ page }) => {
  test.skip(!wideNav(page), 'the row of links shows on wide screens')
  const nav = page.getByRole('navigation', { name: 'Main' })
  await expect(nav.getByRole('link', { name: 'Find a Parish' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(nav.getByRole('button', { name: 'Prayer' })).not.toHaveAttribute('aria-current')
})

test('shows Michigan, with its western counties in Central Time', async ({ page }) => {
  await openState(page, 'michigan')
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(region.locator('optgroup')).toHaveCount(7)
  for (const [name, count] of [
    ['Detroit', 23],
    ['Grosse Pointe and St. Clair Shores', 2],
    ['Dearborn and Downriver', 18],
    ['Livonia and Canton', 11],
    ['Southfield and Royal Oak', 8],
    ['Farmington and Novi', 5],
    ['Pontiac and Rochester', 10],
    ['Warren and Sterling Heights', 15],
    ['Shelby Township and Romeo', 6],
    ['Port Huron and Lapeer', 12],
    ['Monroe County', 7],
    ['Grand Rapids', 35],
    ['Holland and Grand Haven', 10],
    ['Muskegon and Ludington', 25],
    ['Big Rapids and Ionia', 19],
    ['Greater Lansing', 11],
    ['Flint and Genesee County', 10],
    ['Ann Arbor and Livingston County', 15],
    ['Jackson, Adrian and Hillsdale', 8],
    ['Kalamazoo and Battle Creek', 2],
    ['St. Joseph and South Haven', 1],
    ['Saginaw', 20],
    ['Bay City and Midland', 19],
    ['Michigan’s Thumb', 26],
    ['Mount Pleasant and Alma', 13],
    ['Traverse City and Manistee', 14],
    ['Gaylord and Petoskey', 12],
    ['Alpena and Oscoda', 10],
    ['Cadillac and West Branch', 10],
    ['Marquette and Munising', 2],
    ['Sault Ste. Marie and St. Ignace', 9],
    ['Houghton and Ironwood', 4],
    ['Escanaba and Iron Mountain', 7],
  ] as const) {
    await region.selectOption(name)
    await expect(status).toContainText(`at ${count} church`)
  }
  await region.selectOption('Escanaba and Iron Mountain')
  await page
    .getByRole('button', { name: /St\. Cecilia.*Caspian/ })
    .first()
    .click()
  await expect(page.getByRole('dialog', { name: 'St. Cecilia' })).toContainText('Central Time')
  await page.keyboard.press('Escape')
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows Pennsylvania', async ({ page }) => {
  await openState(page, 'pennsylvania')
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(region.locator('optgroup')).toHaveCount(8)
  for (const [name, count] of [
    ['Pittsburgh', 5],
    ['Greensburg and Latrobe', 29],
    ['New Kensington and Murrysville', 16],
    ['Indiana County and Kittanning', 19],
    ['Uniontown and Connellsville', 13],
    ['Erie', 33],
    ['Meadville and Sharon', 18],
    ['Warren and Bradford', 25],
    ['Oil City and DuBois', 23],
    ['Altoona and Bedford', 19],
    ['Johnstown and Somerset', 30],
    ['State College and Lock Haven', 8],
    ['Harrisburg and Carlisle', 20],
    ['York and Gettysburg', 15],
    ['Lancaster and Lebanon', 15],
    ['Chambersburg', 6],
    ['Sunbury and Bloomsburg', 8],
    ['Allentown', 14],
    ['Bethlehem and Easton', 16],
    ['Reading', 12],
    ['Pottsville and Jim Thorpe', 22],
    ['Scranton', 24],
    ['Wilkes-Barre and Pittston', 25],
    ['Hazleton', 10],
    ['The Poconos', 10],
    ['Honesdale and Montrose', 18],
    ['Williamsport', 9],
    ['Towanda and Wellsboro', 9],
    ['Center City and South Philadelphia', 25],
    ['Northeast Philadelphia', 25],
    ['North and West Philadelphia', 26],
    ['Bucks County', 29],
    ['Montgomery County', 45],
    ['Chester County', 25],
    ['Delaware County', 34],
  ] as const) {
    await region.selectOption(name)
    await expect(status).toContainText(`at ${count} church`)
  }
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows Illinois, in Central Time', async ({ page }) => {
  await openState(page, 'illinois')
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(region.locator('optgroup')).toHaveCount(6)
  for (const [name, count] of [
    ['Chicago’s Loop and West Side', 19],
    ['Chicago’s North Side', 20],
    ['Chicago’s Northwest Side', 28],
    ['Chicago’s Southwest Side', 25],
    ['Chicago’s South Side', 22],
    ['Evanston and the North Shore', 17],
    ['Waukegan and Lake County', 15],
    ['Des Plaines and Schaumburg', 21],
    ['Oak Park and Cicero', 18],
    ['Oak Lawn and Orland Park', 19],
    ['Calumet City and Harvey', 9],
    ['Elmhurst and Lombard', 11],
    ['Wheaton and Carol Stream', 13],
    ['Naperville and Downers Grove', 16],
    ['Joliet and Lockport', 9],
    ['New Lenox and Frankfort', 5],
    ['Morris and Yorkville', 7],
    ['Kankakee and Watseka', 20],
    ['Peoria and Pekin', 23],
    ['Bloomington and Pontiac', 16],
    ['Champaign and Danville', 17],
    ['Rock Island and Moline', 21],
    ['Galesburg and Macomb', 7],
    ['LaSalle and Ottawa', 23],
    ['Belleville and East St. Louis', 20],
    ['Waterloo and Red Bud', 10],
    ['Breese and Centralia', 18],
    ['Carbondale and Marion', 18],
    ['Mount Vernon and Olney', 9],
    ['Rockford and Belvidere', 10],
    ['Crystal Lake and McHenry', 10],
    ['Elgin and Carpentersville', 3],
    ['Aurora and St. Charles', 16],
    ['DeKalb and Sycamore', 4],
    ['Dixon and Sterling', 9],
    ['Freeport and Galena', 8],
    ['Springfield and Chatham', 13],
    ['Jacksonville and Petersburg', 8],
    ['Quincy and Pittsfield', 9],
    ['Decatur and Taylorville', 12],
    ['Mattoon and Paris', 12],
    ['Effingham and Newton', 13],
    ['Litchfield and Carlinville', 11],
    ['Alton and Jerseyville', 13],
    ['Edwardsville and Highland', 12],
  ] as const) {
    await region.selectOption(name)
    await expect(status).toContainText(`at ${count} church`)
  }
  await page.getByText('What each region covers').click()
  await expect(page.getByText(/^Calumet City and Harvey: .* in Central Time$/)).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows Wisconsin, in Central Time', async ({ page }) => {
  await openState(page, 'wisconsin')
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(region.locator('optgroup')).toHaveCount(5)
  for (const [name, count] of [
    ['Milwaukee North Side', 28],
    ['Milwaukee South Side', 22],
    ['West Allis and Wauwatosa', 13],
    ['Waukesha and Brookfield', 8],
    ['Pewaukee and Oconomowoc', 13],
    ['West Bend and Hartford', 9],
    ['Cedarburg and Mequon', 8],
    ['Beaver Dam and Mayville', 10],
    ['Fond du Lac and Ripon', 19],
    ['Sheboygan and Plymouth', 11],
    ['Racine and Burlington', 21],
    ['Kenosha and Twin Lakes', 11],
    ['Lake Geneva and Whitewater', 6],
    ['La Crosse and Onalaska', 13],
    ['Tomah and Sparta', 9],
    ['Mauston and Necedah', 7],
    ['Viroqua and Richland Center', 7],
    ['Arcadia and Galesville', 12],
    ['Eau Claire and Menomonie', 5],
    ['Chippewa Falls and Stanley', 10],
    ['Durand and Ellsworth', 3],
    ['Marshfield and Neillsville', 10],
    ['Wausau and Mosinee', 14],
    ['Stevens Point and Plover', 8],
    ['Wisconsin Rapids', 5],
    ['Green Bay and De Pere', 20],
    ['Kewaunee and Luxemburg', 14],
    ['Door County', 8],
    ['Appleton and Kaukauna', 12],
    ['Oshkosh and Neenah', 10],
    ['Manitowoc and Two Rivers', 4],
    ['Chilton and Kiel', 4],
    ['Shawano and Clintonville', 3],
    ['Pulaski and Seymour', 9],
    ['Waupaca and New London', 7],
    ['Marinette and Oconto', 12],
    ['Antigo and Crandon', 5],
    ['Madison and Janesville', 2],
    ['Waunakee and Watertown', 4],
    ['Platteville and Monroe', 6],
    ['Baraboo and Portage', 4],
    ['Superior and Solon Springs', 9],
    ['Ashland and Hurley', 8],
    ['Bayfield and Iron River', 5],
    ['Hayward and Spooner', 3],
    ['Rice Lake and Barron', 4],
    ['Hudson and River Falls', 4],
    ['Amery and Osceola', 3],
    ['Ladysmith and Bruce', 7],
    ['Medford and Park Falls', 10],
    ['Rhinelander and Merrill', 7],
    ['Eagle River and Woodruff', 7],
  ] as const) {
    await region.selectOption(name)
    await expect(status).toContainText(`at ${count} church`)
  }
  await page.getByText('What each region covers').click()
  await expect(page.getByText(/^Wisconsin Rapids: .* in Central Time$/)).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows Minnesota, in Central Time', async ({ page }) => {
  await openState(page, 'minnesota')
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(region.locator('optgroup')).toHaveCount(6)
  for (const [name, count] of [
    ['Minneapolis, North Side', 11],
    ['Minneapolis, South Side', 12],
    ['St. Paul', 17],
    ['Maplewood and Shoreview', 6],
    ['Woodbury and Stillwater', 4],
    ['Blaine and Forest Lake', 9],
    ['Maple Grove and Plymouth', 4],
    ['Edina and Bloomington', 11],
    ['Eagan and Burnsville', 10],
    ['Buffalo and Delano', 3],
    ['Chaska and Waconia', 6],
    ['Shakopee and New Prague', 3],
    ['Faribault and Northfield', 3],
    ['Hastings and Red Wing', 12],
    ['Rochester and Wabasha', 10],
    ['Winona and Caledonia', 11],
    ['Austin and Owatonna', 11],
    ['Mankato and Fairmont', 13],
    ['Worthington and Pipestone', 13],
    ['New Ulm and St. Peter', 9],
    ['Marshall and Redwood Falls', 14],
    ['Willmar and Montevideo', 15],
    ['Hutchinson and Litchfield', 9],
    ['St. Cloud', 14],
    ['Albany and Melrose', 16],
    ['Cold Spring and Paynesville', 7],
    ['Little Falls and Pierz', 5],
    ['Mille Lacs and Foley', 11],
    ['Elk River and Cambridge', 7],
    ['Sauk Centre and Belgrade', 11],
    ['Alexandria and Morris', 13],
    ['Fergus Falls and Wadena', 20],
    ['Duluth and Pine City', 2],
    ['Iron Range and Ely', 2],
    ['Grand Rapids and Bigfork', 5],
    ['Brainerd and Crosslake', 9],
    ['Bemidji and Park Rapids', 3],
    ['Moorhead and Detroit Lakes', 12],
    ['Crookston and Thief River', 6],
  ] as const) {
    await region.selectOption(name)
    await expect(status).toContainText(`at ${count} church`)
  }
  await page.getByText('What each region covers').click()
  await expect(page.getByText(/^Hutchinson and Litchfield: .* in Central Time$/)).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows Iowa, apart from Dubuque', async ({ page }) => {
  await openState(page, 'iowa')
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(region.locator('optgroup')).toHaveCount(3)
  for (const [name, count] of [
    ['Des Moines', 14],
    ['West Des Moines and Ankeny', 19],
    ['Council Bluffs and Harlan', 20],
    ['Atlantic and Guthrie Center', 13],
    ['Creston and Red Oak', 17],
    ['Davenport and Clinton', 19],
    ['Iowa City and Grinnell', 12],
    ['Burlington and Ottumwa', 18],
    ['Sioux City and the northwest', 2],
  ] as const) {
    await region.selectOption(name)
    await expect(status).toContainText(`at ${count} church`)
  }
  await page.getByText('What each region covers').click()
  await expect(page.getByText(/^Burlington and Ottumwa: .* in Central Time$/)).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows Missouri', async ({ page }) => {
  await openState(page, 'missouri')
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(region.locator('optgroup')).toHaveCount(4)
  for (const [name, count] of [
    ['Kansas City, Missouri', 28],
    ['Lee’s Summit and Clinton', 9],
    ['St. Joseph and Chillicothe', 15],
    ['St. Louis', 16],
    ['Florissant and Overland', 6],
    ['Clayton and Chesterfield', 10],
    ['Kirkwood and Mehlville', 13],
    ['St. Charles and O’Fallon', 14],
    ['Washington and Troy', 12],
    ['Festus and Arnold', 6],
    ['Farmington and Perryville', 8],
    ['Jefferson City', 13],
    ['Hermann and Westphalia', 16],
    ['Lake of the Ozarks', 12],
    ['Rolla and St. Robert', 11],
    ['Columbia and Mexico', 13],
    ['Sedalia and Marshall', 11],
    ['Hannibal and Kirksville', 24],
    ['Springfield, Missouri', 7],
    ['Joplin and Neosho', 6],
    ['Monett and Branson', 8],
    ['Lebanon and Bolivar', 2],
    ['Salem and West Plains', 3],
    ['Cape Girardeau and Jackson', 7],
    ['Sikeston and Poplar Bluff', 6],
  ] as const) {
    await region.selectOption(name)
    await expect(status).toContainText(`at ${count} church`)
  }
  await page.getByText('What each region covers').click()
  await expect(page.getByText(/^St\. Joseph and Chillicothe: .* in Central Time$/)).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows Maryland', async ({ page }) => {
  await openState(page, 'maryland')
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(region.locator('optgroup')).toHaveCount(1)
  for (const [name, count] of [
    ['Baltimore', 9],
    ['Baltimore’s suburbs', 14],
    ['Annapolis and Glen Burnie', 10],
    ['Columbia and Ellicott City', 5],
    ['Bel Air and Aberdeen', 5],
    ['Frederick and Westminster', 14],
    ['Hagerstown and Cumberland', 13],
  ] as const) {
    await region.selectOption(name)
    await expect(status).toContainText(`at ${count} church`)
  }
  await page.getByText('What each region covers').click()
  await expect(page.getByText(/^Hagerstown and Cumberland: .* and Oakland$/)).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows Washington, DC, and its Maryland suburbs', async ({ page }) => {
  await openState(page, 'washington-dc')
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(region.locator('optgroup')).toHaveCount(1)
  for (const [name, count] of [
    ['Northwest DC', 24],
    ['Northeast and Southeast DC', 20],
    ['Bethesda and Rockville', 19],
    ['Silver Spring and Wheaton', 16],
    ['Prince George’s County', 35],
    ['Southern Maryland', 31],
  ] as const) {
    await region.selectOption(name)
    await expect(status).toContainText(`at ${count} church`)
  }
  await page.getByText('What each region covers').click()
  await expect(page.getByText(/^Silver Spring and Wheaton: .*, in Maryland$/)).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows Delaware and Maryland’s Eastern Shore', async ({ page }) => {
  await openState(page, 'delaware')
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(region.locator('optgroup')).toHaveCount(1)
  for (const [name, count] of [
    ['Wilmington, Delaware', 13],
    ['Newark and Middletown', 7],
    ['Dover and the beaches', 11],
    ['Maryland’s Eastern Shore', 14],
  ] as const) {
    await region.selectOption(name)
    await expect(status).toContainText(`at ${count} church`)
  }
  await page.getByText('What each region covers').click()
  await expect(page.getByText(/^Maryland’s Eastern Shore: .*, in Maryland$/)).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('shows western New York', async ({ page }) => {
  await openState(page, 'new-york')
  const region = page.getByRole('combobox', { name: 'Region' })
  const status = page.getByRole('status')
  await expect(region.locator('optgroup')).toHaveCount(2)
  for (const [name, count] of [
    ['Buffalo', 21],
    ['Buffalo’s northern suburbs', 18],
    ['Cheektowaga and Lancaster', 12],
    ['Buffalo’s southern suburbs', 18],
    ['Niagara Falls and Lockport', 16],
    ['Batavia and Medina', 11],
    ['Jamestown and Dunkirk', 12],
    ['Olean and Wellsville', 2],
    ['Rochester, New York', 12],
    ['Rochester’s suburbs', 25],
    ['Geneseo and Dansville', 13],
    ['Wayne County, New York', 9],
    ['Geneva and Canandaigua', 14],
    ['Auburn and Ithaca', 14],
    ['Elmira and Corning', 18],
  ] as const) {
    await region.selectOption(name)
    await expect(status).toContainText(`at ${count} church`)
  }
  await page.getByText('What each region covers').click()
  await expect(page.getByText(/^Auburn and Ithaca: .* and Trumansburg$/)).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

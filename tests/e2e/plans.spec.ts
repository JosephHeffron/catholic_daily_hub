import { test, expect } from '@playwright/test'

test('a ticked day of the Advent plan survives a reload', async ({ page }) => {
  await page.goto('/plans/advent')
  await expect(page.getByRole('heading', { name: 'Advent: walking to Christmas' })).toBeVisible()
  const day1 = page.locator('#day-1').getByRole('checkbox', { name: 'Done' })
  // Retried, since a click before hydration changes nothing.
  await expect(async () => {
    if (!(await day1.isChecked())) await day1.click()
    await expect(page.getByText('1 of')).toBeVisible({ timeout: 1000 })
  }).toPass()
  await page.reload()
  await expect(page.locator('#day-1').getByRole('checkbox', { name: 'Done' })).toBeChecked()
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
  expect(
    await page.evaluate(() => Object.keys(localStorage).find((k) => k.startsWith('plan:advent:'))),
  ).toMatch(/^plan:advent:\d{4}$/)
})

test('an Advent day page links to the plan', async ({ page }) => {
  await page.goto('/calendar/2026/12/18')
  await expect(page.getByRole('heading', { name: 'Advent, day 20 of 26' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open the day-by-day plan' })).toHaveAttribute(
    'href',
    '/plans/advent#day-20',
  )
})

test('the Lent plan marks the fast days and links to Confession', async ({ page }) => {
  await page.goto('/plans/lent')
  await expect(page.getByRole('heading', { name: 'Lent: forty days with Christ' })).toBeVisible()
  await expect(page.locator('#day-1')).toContainText('Fast and abstinence today')
  await expect(page.locator('#day-3')).toContainText('Abstinence today')
  await expect(
    page.locator('#day-14').getByRole('link', { name: 'Prepare for Confession' }),
  ).toHaveAttribute('href', '/confession')
})

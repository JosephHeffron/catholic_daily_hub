import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { QUICK_LINKS } from '@/lib/layout/nav'

// The Today page (Unit 110): the other pages are one tap from the first screen, and the long
// parts fold.

test('the links to the other pages are on the first screen, and each opens its page', async ({
  page,
}) => {
  await page.goto('/')
  const links = page.getByRole('navigation', { name: 'Go to' }).getByRole('link')
  await expect(links).toHaveText(QUICK_LINKS.map((l) => l.label))
  // The first row, at least: a day with a long name or a fasting notice pushes the rest down.
  const first = (await links.first().boundingBox())!
  expect(first.y + first.height).toBeLessThanOrEqual(page.viewportSize()!.height)
  // Big enough to tap.
  for (const link of await links.all())
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  for (const { href, label } of QUICK_LINKS) {
    await page.goto('/')
    await page
      .getByRole('navigation', { name: 'Go to' })
      .getByRole('link', { name: label, exact: true })
      .click()
    // Some redirect to today's own page (the month, the day's mysteries).
    await expect(page).toHaveURL(new RegExp(`${href}(/|$)`))
  }
})

test('the long parts fold, and open by touch or keyboard', async ({ page }) => {
  await page.goto('/')
  const steps = page.getByRole('list', { name: 'Pray with today’s Gospel' })
  await expect(steps).toBeHidden()
  await page.getByRole('heading', { level: 3, name: 'Pray with today’s Gospel' }).click()
  await expect(steps.getByRole('listitem')).toHaveCount(5)
  await expect(steps).toBeVisible()

  const rosary = page.getByRole('region', { name: /^Rosary Mysteries/ })
  await expect(rosary.getByRole('list')).toBeHidden()
  await expect(rosary.getByRole('link', { name: 'Pray the Rosary step by step' })).toBeVisible()
  await rosary.locator('summary').focus()
  await page.keyboard.press('Enter')
  await expect(rosary.getByRole('listitem')).toHaveCount(5)
  await expect(rosary.getByRole('list')).toBeVisible()
})

test('a day page folds the same parts but has no link grid', async ({ page }) => {
  await page.goto('/calendar/2026/12/13')
  await expect(page.getByRole('list', { name: 'Pray with the Gospel' })).toBeHidden()
  await expect(page.getByRole('navigation', { name: 'Go to' })).toHaveCount(0)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`no WCAG 2.1 A/AA violations with every part open (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await page.goto('/')
    await page.locator('main details').evaluateAll((all) => {
      for (const d of all) (d as HTMLDetailsElement).open = true
    })
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([])
  })
}

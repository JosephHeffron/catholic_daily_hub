import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function axe(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  return violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.help} — ${v.nodes
        .map((n) => n.target.join(' '))
        .slice(0, 3)
        .join(', ')}`,
  )
}

async function answerAll(page: Page, total: number, check?: () => Promise<void>) {
  for (let i = 1; i <= total; i++) {
    await expect(page.getByText(`Question ${i} of ${total}`)).toBeVisible()
    await page
      .locator('.card ul button')
      .nth(i % 4)
      .click()
    await expect(page.getByText(/^(Correct!|Not quite\.)/)).toBeVisible()
    if (i === 1 && check) await check()
    await page.getByRole('button', { name: i < total ? 'Next question' : 'See my score' }).click()
  }
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`Learn: choose, answer, summary, try again (${colorScheme})`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await page.goto('/learn')
    await expect(page.getByRole('button', { name: 'Start quiz' })).toBeVisible()
    expect(await axe(page)).toEqual([])

    // No category: Start is disabled.
    await page.getByRole('button', { name: 'Clear' }).click()
    await expect(page.getByRole('button', { name: 'Start quiz' })).toBeDisabled()
    await expect(page.getByText('Choose at least one category.')).toBeVisible()

    await page.getByLabel('Bible', { exact: true }).check()
    await page.getByLabel('Saints').check()
    await page.getByLabel('5', { exact: true }).check()
    await page.getByLabel(/^Easy/).check()
    await page.getByRole('button', { name: 'Start quiz' }).click()

    await answerAll(page, 5, async () => {
      expect(await axe(page)).toEqual([])
    })
    await expect(page.getByRole('heading', { name: 'Your score' })).toBeVisible()
    await expect(page.getByText(/^[0-5]\/5$/)).toBeVisible()
    await expect(page.getByText('Bible, Saints · Easy')).toBeVisible()
    await expect(page.locator('#learn-recap + ol > li')).toHaveCount(5)
    expect(await axe(page)).toEqual([])

    // Try again: same settings, a new quiz.
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByText('Question 1 of 5')).toBeVisible()

    // Change settings: the form remembers them, also after a reload.
    await page.reload()
    await expect(page.getByLabel('Bible', { exact: true })).toBeChecked()
    await expect(page.getByLabel('Saints')).toBeChecked()
    await expect(page.getByLabel('Latin')).not.toBeChecked()
    await expect(page.getByLabel('5', { exact: true })).toBeChecked()
    await expect(page.getByLabel(/^Easy/)).toBeChecked()
  })
}

test('Learn says when fewer questions match than asked for', async ({ page }) => {
  await page.goto('/learn')
  await page.getByRole('button', { name: 'Clear' }).click()
  await page.getByLabel('Latin').check()
  await page.getByLabel('20', { exact: true }).check()
  await page.getByLabel(/^Medium/).check()
  await page.getByRole('button', { name: 'Start quiz' }).click()
  await expect(page.getByText('Question 1 of 16')).toBeVisible()
  await expect(page.getByText(/Only 16 questions match/)).toBeVisible()
})

test('Learn: a quiz on one book of the Bible, from the book’s page', async ({ page }) => {
  await page.goto('/bible/genesis')
  await page.getByRole('link', { name: /Quiz on this book/ }).click()
  await expect(page).toHaveURL(/\/learn\?book=genesis$/)
  await expect(page.getByLabel('One book of the Bible')).toBeChecked()
  await expect(page.getByLabel('Book', { exact: true })).toHaveValue('genesis')
  await expect(page.getByRole('group', { name: 'Categories' })).toBeHidden()
  expect(await axe(page)).toEqual([])
  await page.getByLabel('5', { exact: true }).check()
  await page.getByLabel(/^Mixed/).check()
  await page.getByRole('button', { name: 'Start quiz' }).click()
  await answerAll(page, 5)
  await expect(page.getByText(/^Genesis · Mixed$/)).toBeVisible()

  // Back to the categories: the book is forgotten.
  await page.getByRole('button', { name: 'Change settings' }).click()
  await page.getByLabel('Categories', { exact: true }).check()
  await expect(page.getByRole('group', { name: 'Categories' })).toBeVisible()
})

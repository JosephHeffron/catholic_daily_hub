import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const pages = ['/', '/parishes', '/widgets', '/calendar/2026/12/25', '/calendar/2026/12/13', '/calendar/2026/07/14', '/calendar/2027/03/26', '/calendar/2027/02', '/calendar/2027/02/10', '/rosary/joyful', '/saints', '/confession', '/latin', '/latin/puer-natus-in-bethlehem', '/bible', '/bible/lamentations', '/bible/lamentations/5', '/bible/psalms/118', '/quiz', '/learn', '/about', '/privacy', '/terms', '/offline']

// Both colour schemes: the theme (lib/theme.ts) follows prefers-color-scheme.
for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} mode`, () => {
    test.use({ colorScheme })
    for (const path of pages) {
      test(`no WCAG 2.1 A/AA violations on ${path}`, async ({ page }) => {
        await page.goto(path)
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
        const summary = violations.map(v => `${v.id} (${v.impact}): ${v.help} — ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)
        expect(summary).toEqual([])
      })
    }
  })
}

// The quiz's answered and finished states, which only appear after interaction.
for (const colorScheme of ['light', 'dark'] as const) {
  test(`no WCAG 2.1 A/AA violations in the daily quiz's feedback and result (${colorScheme})`, async ({ page }) => {
    test.setTimeout(60_000)
    // No fade-in, so axe never measures a half-transparent colour.
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await page.goto('/quiz')
    const axe = async () => {
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      return violations.map(v => `${v.id} (${v.impact}): ${v.help} — ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)
    }
    for (let i = 1; i <= 5; i++) {
      await page.locator('.card ul button').nth(1).click()
      await expect(page.getByText(/^(Correct!|Not quite\.)/)).toBeVisible()
      if (i === 1) expect(await axe()).toEqual([])
      await page.getByRole('button', { name: i < 5 ? 'Next question' : 'See my score' }).click()
    }
    await expect(page.getByRole('heading', { name: 'Your answers' })).toBeVisible()
    expect(await axe()).toEqual([])
  })
}

// Learn's question and summary, which only appear after interaction.
for (const colorScheme of ['light', 'dark'] as const) {
  test(`no WCAG 2.1 A/AA violations in learn's questions and summary (${colorScheme})`, async ({ page }) => {
    test.setTimeout(60_000)
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await page.goto('/learn')
    const axe = async () => {
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      return violations.map(v => `${v.id} (${v.impact}): ${v.help} — ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)
    }
    await page.getByRole('button', { name: 'Saints' }).click()
    await page.getByText('Medium', { exact: true }).click()
    expect(await axe()).toEqual([])
    await page.getByText('5', { exact: true }).click()
    await page.getByRole('button', { name: 'Start' }).click()
    for (let i = 1; i <= 5; i++) {
      await page.locator('.card ul button').nth(1).click()
      await expect(page.getByText(/^(Correct!|Not quite\.)/)).toBeVisible()
      if (i === 1) expect(await axe()).toEqual([])
      await page.getByRole('button', { name: i < 5 ? 'Next question' : 'See my results' }).click()
    }
    await expect(page.getByRole('heading', { name: 'Your results' })).toBeVisible()
    expect(await axe()).toEqual([])
  })
}

import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const pages = [
  '/',
  '/parishes',
  '/parishes/times',
  '/parishes/times/ohio',
  '/widgets',
  '/calendar/2026/12/25',
  '/calendar/2026/12/13',
  '/calendar/2026/07/14',
  '/calendar/2027/03/26',
  '/calendar/2027/02',
  '/calendar/2027/02/10',
  '/rosary/joyful',
  '/saints',
  '/confession',
  '/latin',
  '/latin/puer-natus-in-bethlehem',
  '/bible',
  '/bible/genesis',
  '/bible/lamentations',
  '/bible/lamentations/5',
  '/bible/psalms/118',
  '/quiz',
  '/quiz/score/2026-12-19/11011',
  '/learn',
  '/install',
  '/embed',
  '/embed/today',
  '/bulletin/2026/12/20',
  '/bulletin/2027/03/21',
  '/sunday/2026/12/20',
  '/plans',
  '/plans/advent',
  '/plans/lent',
  '/about',
  '/privacy',
  '/terms',
  '/offline',
  '/account',
  '/owner',
  '/owner/analytics',
  '/contribute',
  '/questions',
  '/questions?write=1',
]

// Both colour schemes: the theme (lib/theme.ts) follows prefers-color-scheme. Reduced motion
// stops every fade and transition (app/globals.css), so axe never measures a colour mid-way.
for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} mode`, () => {
    test.use({ colorScheme, reducedMotion: 'reduce' })
    for (const path of pages) {
      test(`no WCAG 2.1 A/AA violations on ${path}`, async ({ page }) => {
        await page.goto(path)
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
        const summary = violations.map(
          (v) =>
            `${v.id} (${v.impact}): ${v.help} — ${v.nodes
              .map((n) => n.target.join(' '))
              .slice(0, 3)
              .join(', ')}`,
        )
        expect(summary).toEqual([])
      })
    }
  })
}

// The quiz's answered and finished states, which only appear after interaction.
for (const colorScheme of ['light', 'dark'] as const) {
  test(`no WCAG 2.1 A/AA violations in the daily quiz's feedback and result (${colorScheme})`, async ({
    page,
  }) => {
    test.setTimeout(60_000)
    // No fade-in, so axe never measures a half-transparent colour.
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await page.goto('/quiz')
    const axe = async () => {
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

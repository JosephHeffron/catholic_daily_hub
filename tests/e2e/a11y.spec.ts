import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const pages = ['/', '/parishes', '/widgets', '/calendar/2026/12/25', '/calendar/2026/12/13', '/calendar/2026/07/14', '/calendar/2027/03/26', '/calendar/2027/02', '/calendar/2027/02/10', '/rosary/joyful', '/saints', '/confession', '/latin', '/latin/puer-natus-in-bethlehem', '/bible', '/bible/lamentations', '/bible/lamentations/5', '/bible/psalms/118', '/about', '/privacy', '/terms', '/offline']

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

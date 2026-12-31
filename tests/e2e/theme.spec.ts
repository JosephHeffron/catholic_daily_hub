import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// The dark mode button in the header. Until it is pressed, the site follows the device.
const LIGHT = { page: 'rgb(248, 246, 240)', bar: '#f8f6f0' }
const DARK = { page: 'rgb(17, 20, 25)', bar: '#111419' }

const button = (page: Page) => page.getByRole('button', { name: 'Dark mode' })
/** Waits for it, since a change of theme may fade. */
const looks = (page: Page, colour: string) =>
  expect(page.locator('body')).toHaveCSS('background-color', colour)
const saved = (page: Page) => page.evaluate(() => localStorage.getItem('theme'))
/** The first theme-color that applies, as the browser's own bar reads it. */
const bar = (page: Page) =>
  page.evaluate(
    () =>
      [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].find(
        (m) => !m.media || matchMedia(m.media).matches,
      )?.content,
  )

test.use({ reducedMotion: 'reduce' })

for (const [device, other, own, chosen] of [
  ['light', 'dark', LIGHT, DARK],
  ['dark', 'light', DARK, LIGHT],
] as const)
  test(`on a ${device} device, the button switches to ${other} and it stays`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    // The day page's painting, which Wikimedia refuses when asked too often. On the context, as the
    // service worker may be the one asking.
    await page.context().route('https://upload.wikimedia.org/**', (route) =>
      route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="720"/>',
      }),
    )
    await page.emulateMedia({ colorScheme: device })
    await page.goto('/about')
    await expect(button(page)).toHaveAttribute('aria-pressed', String(device === 'dark'))
    await looks(page, own.page)

    await button(page).click()
    await expect(button(page)).toHaveAttribute('aria-pressed', String(other === 'dark'))
    await looks(page, chosen.page)
    expect(await saved(page)).toBe(other)
    expect(await bar(page)).toBe(chosen.bar)
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect(violations.map((v) => v.id)).toEqual([])

    // Another page has it before anything is drawn, so it never flashes.
    await page.addInitScript(() => {
      const w = window as unknown as { __first?: string }
      new MutationObserver((_, o) => {
        if (!document.body) return
        w.__first = getComputedStyle(document.body).backgroundColor
        o.disconnect()
      }).observe(document, { childList: true, subtree: true })
    })
    await page.goto('/calendar/2026/12/25')
    expect(await page.evaluate(() => (window as unknown as { __first?: string }).__first)).toBe(
      chosen.page,
    )
    await expect(button(page)).toHaveAttribute('aria-pressed', String(other === 'dark'))
    await expect.poll(() => bar(page)).toBe(chosen.bar)

    // Back to what the device uses: nothing is kept, and the device is followed again.
    await button(page).click()
    await looks(page, own.page)
    expect(await saved(page)).toBeNull()
    await page.emulateMedia({ colorScheme: other })
    await looks(page, chosen.page)
    await expect(button(page)).toHaveAttribute('aria-pressed', String(other === 'dark'))
    expect(errors).toEqual([])
  })

test('other open tabs follow, and the header fits on a small phone', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/about')
  const tab = await context.newPage()
  await tab.goto('/terms')
  await button(page).click()
  await looks(page, DARK.page)
  await looks(tab, DARK.page)
  await expect(button(page)).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Menu' })).toBeInViewport({ ratio: 1 })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0)
})

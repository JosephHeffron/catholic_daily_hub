import { expect, test, type Page } from '@playwright/test'
import { canBeOwner, expectAccessible, fromNewAddress, signInAsOwner, signUp } from './member'

/** What the page sends to the visit counter, as it is sent. */
function sentBy(page: Page) {
  const sent: unknown[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).pathname === '/api/count') sent.push(r.postDataJSON())
  })
  return sent
}

test.describe('site statistics', () => {
  test.use({ serviceWorkers: 'block' })
  test.beforeEach(({ page }) => fromNewAddress(page))

  test('show nothing to anyone but the owner', async ({ page }) => {
    const refused = page.getByText('Only the site’s owner can open this page.')
    await page.goto('/owner/analytics')
    await expect(refused).toBeVisible()
    await signUp(page)
    await page.goto('/owner/analytics')
    await expect(refused).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Website traffic' })).toHaveCount(0)
    expect((await page.request.get('/api/owner/analytics')).status()).toBe(403)
  })

  test('a visit is counted once, with only the page and a rough source', async ({ page }) => {
    const sent = sentBy(page)
    await page.goto('/about')
    await expect.poll(() => sent.length).toBe(1)
    const screen = page.viewportSize()!.width < 768 ? 'phone' : 'large'
    expect(sent[0]).toEqual({ page: '/about', visit: { from: 'direct', screen } })
    await page.goto('/terms')
    await expect.poll(() => sent.length).toBe(2)
    expect(sent[1]).toEqual({ page: '/terms' })
    expect(await page.context().cookies()).toEqual([])
  })

  test('someone who asks not to be counted isn’t', async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }),
    )
    const sent = sentBy(page)
    await page.goto('/about')
    await page.waitForTimeout(2000)
    expect(sent).toEqual([])
  })

  test('the owner sees visits, accounts and parishes', async ({ page, browser }) => {
    test.skip(!canBeOwner, 'needs OWNER_USERNAME and Redis')
    test.setTimeout(60_000)
    const sent = sentBy(page)
    await page.goto('/parishes/times/ohio')
    await expect.poll(() => sent.length).toBe(1)
    const church = page.getByRole('table').getByRole('button').first()
    await church.click()
    await expect.poll(() => sent.length).toBe(2)

    const owner = await signInAsOwner(browser)
    await owner.setViewportSize(page.viewportSize()!)
    const own = sentBy(owner)
    await owner.getByRole('link', { name: /^Owner page/ }).click()
    await owner.getByRole('link', { name: 'Site statistics' }).click()
    for (const name of ['Website traffic', 'Accounts', 'Parishes'])
      await expect(owner.getByRole('heading', { name, exact: true })).toBeVisible()
    await expect(owner.getByRole('rowheader', { name: 'Mass times: Ohio' })).toBeVisible()
    await expect(owner.getByRole('row', { name: /^Ohio \d+/ })).toBeVisible()
    await owner.getByRole('button', { name: '3 months' }).click()
    await expect(owner.getByRole('heading', { name: 'Pages opened, by week' })).toBeVisible()
    await expectAccessible(owner)
    const overflow = await owner.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBe(0)
    await owner.waitForTimeout(1500)
    expect(own).toEqual([])
    await owner.context().close()
  })
})

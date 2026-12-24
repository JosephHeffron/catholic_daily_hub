import AxeBuilder from '@axe-core/playwright'
import { expect, type Browser, type Page } from '@playwright/test'
import { createAccount } from '@/lib/accounts/accounts'

export const PASSWORD = 'candle river window'
export const OWNER = process.env.OWNER_USERNAME
/** The owner's account can be made only when the tests reach the site's stand-in Redis. */
export const canBeOwner = !!OWNER && !!process.env.UPSTASH_REDIS_REST_URL

let count = 0
export const newName = () =>
  `T${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}${++count}`

/** Each test comes from an address of its own, or they would use up one another's limits. */
export const fromNewAddress = (page: Page) =>
  page.setExtraHTTPHeaders({ 'x-real-ip': `e2e-${Math.random()}` })

/** Makes an account through the form, and stays signed in. */
export async function signUp(page: Page, name = newName()) {
  await page.goto('/account')
  await page.getByRole('button', { name: 'Create an account' }).click()
  await page.getByLabel('Username').fill(name)
  await page.getByLabel('Email').fill(`${name}@example.com`)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('checkbox', { name: /13 or older/ }).check()
  await page.getByRole('button', { name: 'Create my account' }).click()
  await expect(page.getByRole('heading', { name, level: 2 })).toBeFocused()
  return name
}

export async function signIn(page: Page, who: string, password: string) {
  await page.goto('/account')
  await page.getByLabel('Username or email').fill(who)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).last().click()
}
export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([])
}

/** A page of its own, signed in as the owner. Close its context afterwards. */
export async function signInAsOwner(browser: Browser): Promise<Page> {
  // Nobody can sign up with the owner's name, so the account is put in the stand-in Redis. Another
  // test may have done it already.
  delete process.env.OWNER_USERNAME
  await createAccount({ username: OWNER!, email: 'owner@example.com', password: PASSWORD })
  process.env.OWNER_USERNAME = OWNER
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const page = await context.newPage()
  await fromNewAddress(page)
  await signIn(page, OWNER!, PASSWORD)
  await expect(page.getByRole('link', { name: /^Owner page/ })).toBeVisible()
  return page
}

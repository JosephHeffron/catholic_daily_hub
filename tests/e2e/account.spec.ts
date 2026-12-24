import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { createAccount } from '@/lib/accounts/accounts'
import { openMainNav, wideNav } from './nav'

const PASSWORD = 'candle river window'
const NEW_PASSWORD = 'garden lantern stone'
const OWNER = process.env.OWNER_USERNAME

let count = 0
const newName = () =>
  `T${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}${++count}`

/** Each test comes from an address of its own, or they would use up one another's limits. */
const fromNewAddress = (page: Page) =>
  page.setExtraHTTPHeaders({ 'x-real-ip': `e2e-${Math.random()}` })

async function signUp(page: Page, name = newName()) {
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
async function signIn(page: Page, who: string, password: string) {
  await page.goto('/account')
  await page.getByLabel('Username or email').fill(who)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).last().click()
}
async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([])
}

test.describe('accounts', () => {
  // The worker's own requests don't carry the test's address; it has a test of its own below.
  test.use({ serviceWorkers: 'block' })
  test.beforeEach(({ page }) => fromNewAddress(page))

  test('a visitor signs up, signs out, and signs in again by email', async ({ page }) => {
    const name = await signUp(page)
    await expect(page.getByText(`${name}@example.com`)).toBeVisible()
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    // Scripts can't read the sign-in cookie.
    expect(await page.evaluate(() => document.cookie)).not.toContain('session')

    // The header knows them on the next page, without asking the server.
    const asked: string[] = []
    page.on('request', (r) => {
      if (new URL(r.url()).pathname.startsWith('/api/account')) asked.push(r.url())
    })
    await page.goto('/about')
    await expect((await openMainNav(page)).getByRole('link', { name })).toBeVisible()
    expect(asked).toEqual([])

    await page.goto('/account')
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page.getByRole('heading', { name: 'Sign in', level: 2 })).toBeVisible()
    await signIn(page, `${name}@example.com`, 'not the password')
    await expect(page.getByRole('alert').filter({ hasText: 'isn’t right' })).toBeVisible()
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: 'Sign in', exact: true }).last().click()
    await expect(page.getByRole('heading', { name, level: 2 })).toBeVisible()
  })

  test('the sign-up form says what to put right', async ({ page }) => {
    await page.goto('/account')
    await page.getByRole('button', { name: 'Create an account' }).click()
    const create = page.getByRole('button', { name: 'Create my account' })
    await page.getByLabel('Username').fill('no spaces please')
    await create.click()
    await expect(page.getByLabel('Username')).toBeFocused()
    await expect(page.getByLabel('Username')).toHaveAttribute('aria-invalid', 'true')
    await page.getByLabel('Username').fill(newName())
    await page.getByLabel('Email').fill('someone@example')
    await create.click()
    await expect(page.getByLabel('Email')).toBeFocused()
    await page.getByLabel('Email').fill('someone@example.com')
    await page.getByLabel('Password', { exact: true }).fill('password123')
    await create.click()
    await expect(page.getByLabel('Password', { exact: true })).toBeFocused()
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await create.click()
    await expect(page.getByRole('alert').filter({ hasText: '13 or older' })).toBeVisible()
    await expectAccessible(page)
  })

  test('a member changes their password, then deletes the account', async ({ page }) => {
    const name = await signUp(page)
    await page.getByText('Change password').click()
    await page.getByLabel('Current password').fill(PASSWORD)
    await page.getByLabel('New password').fill(NEW_PASSWORD)
    await page.getByRole('button', { name: 'Save new password' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'is changed' })).toBeVisible()
    await expectAccessible(page)

    await page.getByText('Delete my account').first().click()
    await page.getByLabel('Your password').fill(NEW_PASSWORD)
    await page.getByRole('button', { name: 'Delete my account' }).click()
    await expect(page.getByRole('heading', { name: 'Sign in', level: 2 })).toBeVisible()
    await signIn(page, name, NEW_PASSWORD)
    await expect(page.getByRole('alert').filter({ hasText: 'isn’t right' })).toBeVisible()
  })

  test('the owner page shows nothing to anyone else', async ({ page }) => {
    await page.goto('/owner')
    await expect(page.getByText('Only the site’s owner can open this page.')).toBeVisible()
    await signUp(page)
    await expect(page.getByRole('link', { name: /Owner page/ })).toHaveCount(0)
    await page.goto('/owner')
    await expect(page.getByText('Only the site’s owner can open this page.')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Members' })).toHaveCount(0)
  })

  test('a visitor who never signed in makes no account requests', async ({ page }) => {
    const asked: string[] = []
    page.on('request', (r) => {
      if (/^\/api\/(account|owner)/.test(new URL(r.url()).pathname)) asked.push(r.url())
    })
    for (const path of ['/', '/quiz', '/parishes/times']) {
      await page.goto(path)
      await expect((await openMainNav(page)).getByRole('link', { name: 'Sign in' })).toBeVisible()
    }
    expect(asked).toEqual([])
  })

  test('the owner sends a temporary password to someone who forgot theirs', async ({
    page,
    browser,
  }) => {
    test.skip(!OWNER || !process.env.UPSTASH_REDIS_REST_URL, 'needs OWNER_USERNAME and Redis')
    test.setTimeout(60_000)
    // Nobody can sign up with the owner's name, so the account is put in the stand-in Redis. The
    // other project may have done it already.
    delete process.env.OWNER_USERNAME
    await createAccount({ username: OWNER!, email: 'owner@example.com', password: PASSWORD })
    process.env.OWNER_USERNAME = OWNER

    const name = await signUp(page)
    await page.getByRole('button', { name: 'Sign out' }).click()
    await page.getByRole('button', { name: 'Forgot password?' }).click()
    await page.getByLabel('Username or email').fill(name)
    await page.getByRole('button', { name: 'Ask for a new password' }).click()
    await expect(page.getByRole('heading', { name: 'Your request is in' })).toBeFocused()

    const context = await browser.newContext({ serviceWorkers: 'block' })
    const owner = await context.newPage()
    await fromNewAddress(owner)
    await signIn(owner, OWNER!, PASSWORD)
    await owner.getByRole('link', { name: /Owner page \(\d+ waiting\)/ }).click()
    await expect(owner.getByRole('button', { name: `Block ${OWNER}`, exact: true })).toHaveCount(0)
    const request = owner.getByRole('listitem').filter({ hasText: name }).first()
    await request.getByRole('button', { name: 'Make temporary password' }).click()
    const temporary = await request.locator('code').innerText()
    const email = new URL(
      (await request.getByRole('link', { name: 'Open email' }).getAttribute('href'))!,
    )
    expect(decodeURIComponent(email.pathname)).toBe(`${name.toLowerCase()}@example.com`)
    expect(email.searchParams.get('body')).toContain(temporary)
    await expectAccessible(owner)
    await request.getByRole('button', { name: /take it off the list/ }).click()
    await expect(owner.locator('code')).toHaveCount(0)

    // The temporary password opens one thing only: choosing a new one.
    await signIn(page, name, temporary)
    await expect(page.getByRole('heading', { name: 'Choose a new password' })).toBeVisible()
    await expect(page.getByText('Delete my account')).toHaveCount(0)
    await page.getByLabel('New password').fill(NEW_PASSWORD)
    await page.getByRole('button', { name: 'Save new password' }).click()
    await expect(page.getByRole('heading', { name, level: 2 })).toBeVisible()

    // Blocked, they are signed out at once.
    await owner.getByLabel('Find a member').fill(name)
    await owner.getByRole('button', { name: 'Find' }).click()
    owner.once('dialog', (d) => d.accept())
    await owner
      .getByRole('button', { name: `Block ${name}`, exact: true })
      .first()
      .click()
    await expect(
      owner.getByRole('button', { name: `Unblock ${name}`, exact: true }).first(),
    ).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Sign in', level: 2 })).toBeVisible()
    await signIn(page, name, NEW_PASSWORD)
    await expect(page.getByRole('alert').filter({ hasText: 'blocked' })).toBeVisible()
    await context.close()
  })
})

test('the offline worker keeps no account answers', async ({ page }) => {
  test.skip(!process.env.CI, 'only the production build has the worker')
  await fromNewAddress(page)
  await page.goto('/about')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await page.goto('/account')
  await expect(page.getByLabel('Username or email')).toBeVisible()
  // Through the worker: a GET it does keep, and the account's, which it must not.
  const kept = await page.evaluate(async () => {
    await fetch('/api/today').then((r) => r.text())
    await fetch('/api/account').then((r) => r.text())
    const find = async (path: string) => {
      for (const name of await caches.keys())
        for (const r of await (await caches.open(name)).keys())
          if (new URL(r.url).pathname.startsWith(path)) return true
      return false
    }
    for (let i = 0; i < 50 && !(await find('/api/today')); i++)
      await new Promise((done) => setTimeout(done, 100))
    return { today: await find('/api/today'), account: await find('/api/account') }
  })
  expect(kept).toEqual({ today: true, account: false })
})

test('the account link fits the header', async ({ page }) => {
  test.skip(!wideNav(page), 'phones have it in the Menu')
  await page.goto('/about')
  for (const width of [1024, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow, `${width} px`).toBe(0)
  }
})

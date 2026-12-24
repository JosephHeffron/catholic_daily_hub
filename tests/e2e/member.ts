import { expect, type Page } from '@playwright/test'

export const PASSWORD = 'candle river window'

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

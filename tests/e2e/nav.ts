import type { Page } from '@playwright/test'

/** Whether the page shows the full nav row (wide screens) rather than the Menu button. */
export const wideNav = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024

/**
 * The main navigation, opened so its links can be clicked: on phones the Menu button is
 * pressed; on wide screens the named dropdown (Prayer, Learn) is opened, if one is given.
 */
export async function openMainNav(page: Page, group?: string) {
  const nav = page.getByRole('navigation', { name: 'Main' })
  if (!wideNav(page)) await nav.getByRole('button', { name: 'Menu' }).click()
  else if (group) await nav.getByRole('button', { name: group }).click()
  return nav
}

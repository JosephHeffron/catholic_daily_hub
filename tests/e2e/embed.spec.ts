import { test, expect } from '@playwright/test'

test('the parish embed may be framed; the rest of the site may not', async ({ request }) => {
  const embed = await request.get('/embed/today?tiles=day,quiz')
  expect(embed.ok()).toBeTruthy()
  expect(embed.headers()['content-security-policy']).toContain('frame-ancestors *')
  expect(embed.headers()['x-frame-options']).toBeUndefined()
  const html = await embed.text()
  expect(html).toContain('Take today’s quiz')
  expect(html).not.toContain('<script')

  for (const path of ['/', '/embed']) {
    const res = await request.get(path)
    expect(res.headers()['content-security-policy']).toContain("frame-ancestors 'none'")
    expect(res.headers()['x-frame-options']).toBe('DENY')
  }
})

test('the embed page builds a snippet and previews it', async ({ page }) => {
  await page.goto('/embed')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Put today on your website' }),
  ).toBeVisible()
  // Retried, since a click before hydration changes nothing.
  await expect(async () => {
    const saint = page.getByLabel('Saint of the day')
    if (await saint.isChecked()) await saint.click()
    await expect(page.getByLabel('Code for your website')).toHaveValue(
      /\/embed\/today\?tiles=day%2Cgospel%2Cquestion%2Cquiz/,
      { timeout: 1000 },
    )
  }).toPass()
  const frame = page.frameLocator('iframe[title="Preview of the parish embed"]')
  await expect(frame.getByRole('link', { name: 'Take today’s quiz' })).toBeVisible()
})

test('the bulletin insert redirects to a Sunday and prints without the site’s nav', async ({
  page,
}) => {
  await page.goto('/bulletin/2026/12/18')
  await expect(page).toHaveURL(/\/bulletin\/2026\/12\/20$/)
  await expect(page.getByRole('heading', { name: '4th Sunday of Advent' })).toBeVisible()
  await expect(page.getByText(/Holy day of obligation/)).toBeVisible()
  await expect(page.getByRole('img', { name: /QR code/ })).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('navigation').first()).toBeHidden()
  await expect(page.getByRole('button', { name: 'Print this insert' })).toBeHidden()
  await expect(page.getByRole('heading', { name: '4th Sunday of Advent' })).toBeVisible()
})

test('Sunday prep redirects to the Sunday and has something for children', async ({ page }) => {
  await page.goto('/sunday/2026/12/19')
  await expect(page).toHaveURL(/\/sunday\/2026\/12\/20$/)
  await expect(page.getByRole('heading', { name: '4th Sunday of Advent' })).toBeVisible()
  await expect(page.getByText('For younger children')).toBeVisible()
  await expect(page.getByRole('heading', { name: '4. This week, together' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'bulletin insert for this Sunday' })).toHaveAttribute(
    'href',
    '/bulletin/2026/12/20',
  )
})

import { test, expect } from '@playwright/test'
import { openMainNav, wideNav } from './nav'

const calendarPath = '/calendar/2025/10/20'

test('homepage renders core cards', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Saint / Feast of the Day' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Mass Readings' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Liturgy of the Hours' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Daily Catechism Insight' })).toBeVisible()
})

test('calendar date renders and shows correct rosary set', async ({ page }) => {
  await page.goto(calendarPath)
  await expect(page.getByRole('heading', { name: /Rosary Mysteries — Joyful/ })).toBeVisible()
})

test('home page shows the devotions cards', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Prayer of the Day' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /^(The Angelus|Regina Caeli)$/ })).toBeVisible()
  await expect(page.getByText(/^Next at \d\d:00/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Novenas' })).toBeVisible()
})

test('widgets page shows compact tiles', async ({ page }) => {
  await page.goto('/widgets')
  for (const name of [
    'Saint of the Day',
    'Daily Gospel',
    'Rosary Today',
    'Liturgical Color',
    'On This Day',
  ]) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  }
  await expect(page.getByRole('heading', { name: /^(The Angelus|Regina Caeli)$/ })).toBeVisible()
  // Live data, not the old placeholder descriptions.
  await expect(page.getByText('Name + 1-line virtue.')).toHaveCount(0)
})

test('health endpoint and cron prewarm respond', async ({ request }) => {
  const health = await request.get('/health')
  expect(health.ok()).toBeTruthy()
  const healthJson = await health.json()
  expect(healthJson).toHaveProperty('status')

  // Against `npm run dev` no secret is needed; against a production build, export CRON_SECRET.
  const secret = process.env.CRON_SECRET
  const cron = await request.get('/api/cron/prewarm', {
    headers: secret ? { Authorization: `Bearer ${secret}` } : {},
  })
  expect(cron.ok()).toBeTruthy()
  const cronJson = await cron.json()
  expect(cronJson.ok).toBeTruthy()
})

test('cron prewarm rejects a wrong secret', async ({ request }) => {
  const res = await request.get('/api/cron/prewarm', {
    headers: { Authorization: 'Bearer not-the-secret' },
  })
  // 401 when a secret is configured or in production; dev without a secret allows any caller.
  expect([200, 401]).toContain(res.status())
})

test('api/today rejects an invalid date', async ({ request }) => {
  const res = await request.get('/api/today?date=2026-02-30')
  expect(res.status()).toBe(400)
})

test('the hero card names the day and takes its liturgical colour', async ({ page }) => {
  await page.goto('/calendar/2026/12/13') // Gaudete Sunday
  const hero = page.getByRole('region', { name: '3rd Sunday of Advent' })
  await expect(hero).toBeVisible()
  await expect(hero.getByText('Sunday, December 13, 2026')).toBeVisible()
  await expect(hero.getByText('Rose', { exact: true })).toBeVisible()
  await expect(page.locator('[data-lit="rose"]').first()).toBeVisible()
  // The day is the page's title, and the readings come straight after it.
  await expect(page.getByRole('heading', { level: 1, name: '3rd Sunday of Advent' })).toBeVisible()
  const headings = await page.locator('main h2:not(.sr-only)').allTextContents()
  expect(headings.slice(0, 3)).toEqual([
    'The Word, the saints and prayer',
    'Mass Readings',
    'Saint / Feast of the Day',
  ])
})

test('month view marks Lent, fasting and holy days, and links to each day', async ({ page }) => {
  await page.goto('/calendar/2027/02')
  await expect(page.getByRole('heading', { level: 1, name: 'February 2027' })).toBeVisible()
  const ash = page.getByRole('link', {
    name: /Wednesday, February 10.*Ash Wednesday.*Lent begins.*Fast and abstinence/,
  })
  await expect(ash).toBeVisible()
  await expect(page.getByRole('link', { name: /Friday, February 12.*Abstinence/ })).toBeVisible()
  // Plain weekdays are left out of the list.
  await expect(page.getByRole('link', { name: /Monday, February 1\b/ })).toHaveCount(0)

  await ash.click()
  await expect(page).toHaveURL(/\/calendar\/2027\/02\/10$/)
  await expect(page.getByText('Day of fasting and abstinence.')).toBeVisible()
  await page.getByRole('link', { name: 'Month view' }).click()
  await expect(page).toHaveURL(/\/calendar\/2027\/02$/)

  await page.goto('/calendar/2026/12')
  await expect(
    page.getByRole('link', { name: /Tuesday, December 8.*Holy day of obligation/ }),
  ).toBeVisible()
  await page.getByRole('link', { name: '← November 2026' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'November 2026' })).toBeVisible()
})

test('calendar redirects to this month and rejects bad months', async ({ page, request }) => {
  await page.goto('/calendar')
  await expect(page).toHaveURL(/\/calendar\/\d{4}\/\d{2}$/)
  await expect(page.locator('a[aria-current="date"]')).toHaveCount(1)
  expect((await request.get('/calendar/2027/13')).status()).toBe(404)
  expect((await request.get('/calendar/1899/12')).status()).toBe(404)
})

test('rosary step-through counts beads with the keyboard and moves through the decades', async ({
  page,
}) => {
  await page.goto('/rosary/joyful')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Pray the Rosary: the Joyful Mysteries' }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Opening prayers' })).toBeVisible()

  const counter = page.getByRole('button', { name: /^Hail Mary \d+$/ })
  await counter.focus()
  for (let i = 0; i < 3; i++) await page.keyboard.press('Space')
  await expect(page.getByText('3 of 3 Hail Marys, done.')).toBeVisible()
  await expect(counter).toBeDisabled()
  const next = page.getByRole('button', { name: 'Next: The Annunciation →' })
  await expect(next).toBeFocused()

  await page.keyboard.press('Enter')
  const heading = page.getByRole('heading', {
    level: 2,
    name: 'First Joyful Mystery: The Annunciation',
  })
  await expect(heading).toBeFocused()
  await expect(page.getByText('Lk 1:26-38 · Fruit: Humility')).toBeVisible()
  await expect(page.getByText('0 of 10 Hail Marys')).toBeVisible()
  await page.getByRole('button', { name: 'Hail Mary 1' }).click()
  await page.getByRole('button', { name: 'Hail Mary 2' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('1 of 10 Hail Marys')).toBeVisible()

  await page.getByText('The Fatima Prayer').click()
  await expect(page.getByText(/^O my Jesus, forgive us our sins/)).toBeVisible()

  // Back keeps the opening's count.
  await page.getByRole('button', { name: '← Previous' }).click()
  await expect(page.getByText('3 of 3 Hail Marys, done.')).toBeVisible()

  await page.getByRole('link', { name: 'Sorrowful' }).click()
  await expect(page).toHaveURL(/\/rosary\/sorrowful$/)
  await expect(page.getByRole('heading', { level: 2, name: 'Opening prayers' })).toBeVisible()
  expect((await page.request.get('/rosary/sad')).status()).toBe(404)
})

test('the rosary card links to today’s mysteries', async ({ page }) => {
  await page.goto(calendarPath)
  await page.getByRole('link', { name: 'Pray the Rosary step by step' }).click()
  await expect(page).toHaveURL(/\/rosary\/joyful$/)
  await page.goto('/rosary')
  await expect(page).toHaveURL(/\/rosary\/(joyful|sorrowful|glorious|luminous)$/)
})

test('the readings card guides prayer with the Gospel, linking to it and never quoting it', async ({
  page,
}) => {
  // Palm Sunday 2027: the Mass Gospel, not the procession Gospel (Mark 11:1-10).
  await page.goto('/calendar/2027/03/21')
  const card = page.locator('section[aria-labelledby="readings"]')
  await card.getByRole('heading', { level: 3, name: 'Pray with the Gospel' }).click() // unfold
  const read = card.getByRole('link', { name: 'Mark 14:1-15:47 at USCCB' })
  await expect(read).toHaveAttribute('href', /bible\.usccb\.org\/bible\/readings\/032127\.cfm$/)
  const steps = card.getByRole('list', { name: 'Pray with the Gospel' }).getByRole('listitem')
  await expect(steps).toHaveCount(5)
  await expect(steps.nth(3)).toContainText(/^Ponder\. .+\?/)

  await page.goto('/')
  await expect(
    page.getByRole('heading', { level: 3, name: 'Pray with today’s Gospel' }),
  ).toBeVisible()
})

test('cards can be hidden, stay hidden after a reload without flashing, and the layout resets', async ({
  page,
}) => {
  await page.goto('/')
  const news = page.getByRole('heading', { level: 2, name: 'Latest Catholic News' })
  const quote = page.getByRole('heading', { level: 2, name: 'Quote of the Day' })
  await expect(news).toBeVisible()

  await page.getByText('Customise this page').click()
  await page.getByRole('checkbox', { name: 'Latest Catholic News' }).uncheck()
  await page.getByRole('checkbox', { name: 'Quote of the Day' }).uncheck()
  await expect(news).toBeHidden()
  await expect(quote).toBeHidden()
  await expect(page.getByText('Customise this page (2 hidden)')).toBeVisible()

  // Hidden in the first paint: the head script sets data-hide before the body is drawn.
  await page.reload({ waitUntil: 'commit' })
  await page.waitForSelector('main')
  expect(await page.locator('html').getAttribute('data-hide')).toBe('news quote')
  await expect(news).toBeHidden()
  // Day pages honour it too.
  await page.goto('/calendar/2025/10/20')
  await expect(page.getByRole('heading', { level: 2, name: 'Latest Catholic News' })).toBeHidden()
  await expect(page.getByRole('heading', { level: 2, name: /Rosary Mysteries/ })).toBeVisible()

  await page.getByText('Customise this page (2 hidden)').click()
  await page.getByRole('button', { name: 'Reset layout' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Latest Catholic News' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Reset layout' })).toBeDisabled()
  expect(await page.evaluate(() => localStorage.getItem('hiddenCards'))).toBeNull()
})

test('the sacred art card shows the feast’s painting with its credit', async ({ page }) => {
  // Serve a tiny image in place of Wikimedia's, so the test doesn't depend on it.
  const pixel = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
    'base64',
  )
  const requested: string[] = []
  await page.route('https://upload.wikimedia.org/**', (route) => {
    requested.push(route.request().url())
    return route.fulfill({ status: 200, contentType: 'image/png', body: pixel })
  })
  await page.goto('/calendar/2026/12/25')
  const card = page.locator('[data-card="art"]')
  await expect(card.getByRole('heading', { level: 2, name: 'Sacred Art' })).toBeVisible()
  const img = card.getByRole('img', { name: /shepherds kneel around the newborn Christ/ })
  await img.scrollIntoViewIfNeeded()
  await expect(img).toBeVisible()
  await expect(card).toContainText('Adoration of the Shepherds')
  await expect(card).toContainText('Gerard van Honthorst, 1622')
  await expect(card.getByRole('link', { name: 'Wikimedia Commons' })).toHaveAttribute(
    'href',
    /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/,
  )
  // Loaded straight from Wikimedia, not through the image optimiser.
  await expect.poll(() => requested.length).toBeGreaterThan(0)
  expect(await img.getAttribute('src')).toMatch(
    /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//,
  )
})

test('a wide painting shows whole, and a tall one doesn’t stretch the top of the page', async ({
  page,
}) => {
  // Leonardo's Annunciation (twice as wide as tall), and El Greco's Pentecost (twice as
  // tall as wide), at their own sizes.
  for (const [day, title, width, height] of [
    ['2026/12/24', 'The Annunciation', 960, 435],
    ['2027/05/16', 'Pentecost', 960, 2085],
  ]) {
    await page.route('https://upload.wikimedia.org/**', (route) =>
      route.fulfill({
        contentType: 'image/svg+xml',
        body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`,
      }),
    )
    await page.goto(`/calendar/${day}`)
    const card = page.locator('[data-card="art"]')
    await expect(card).toContainText(String(title))
    const img = card.getByRole('img')
    await expect(img).toHaveJSProperty('naturalHeight', height)
    await expect(img).toHaveCSS('object-fit', 'contain')
    expect((await img.boundingBox())!.height).toBeLessThanOrEqual(480)
  }
})

test('the saint index filters as you type and links to each day', async ({ page }) => {
  await page.goto('/saints')
  await expect(
    page.getByRole('heading', { level: 1, name: /Saints and feasts of \d{4}/ }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'January' })).toBeVisible()
  await page.getByLabel('Search saints and feasts').fill('joseph')
  const joseph = page.getByRole('link', { name: /Joseph, Husband of Mary/ })
  await expect(joseph).toBeVisible()
  await expect(page.getByRole('link', { name: 'All Saints' })).toHaveCount(0)
  await expect(page.getByText(/^\d+ match(es)?$/)).toBeVisible()
  await joseph.click()
  await expect(page).toHaveURL(/\/calendar\/\d{4}\/03\/(19|20)$/)

  await page.goto('/saints')
  await page.getByLabel('Search saints and feasts').fill('zzzz')
  await expect(page.getByText('No saint or feast matches “zzzz”.', { exact: false })).toBeVisible()
})

test('the confession guide opens each commandment and walks through the rite', async ({ page }) => {
  await page.goto('/confession')
  await expect(
    page.getByRole('heading', { level: 1, name: 'How to go to Confession' }),
  ).toBeVisible()
  const question = page.getByText('Have I missed Mass on a Sunday', { exact: false })
  await expect(question).toBeHidden()
  await page.getByText('3. Remember thou keep holy the Sabbath day.').click()
  await expect(question).toBeVisible()
  await expect(
    page.getByRole('heading', { level: 3, name: 'Pray an Act of Contrition' }),
  ).toBeVisible()
  await expect(page.getByText('O my God, I am heartily sorry', { exact: false })).toBeVisible()
  await expect(
    page.getByText('Bless me, Father, for I have sinned.', { exact: false }),
  ).toBeVisible()
})

test('the Latin page finds a hymn and shows it beside the English, which can be hidden', async ({
  page,
}) => {
  await page.goto('/')
  // Latin is in the Learn menu (on phones, in the Menu); it opens on click and marks the page you are on.
  const nav = await openMainNav(page, 'Learn')
  await nav.getByRole('link', { name: /^Latin/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Learn Latin' })).toBeVisible()
  if (wideNav(page)) {
    await expect(nav.getByRole('button', { name: 'Learn' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    await expect(nav.getByRole('button', { name: 'Learn' })).toHaveAttribute('aria-current', 'page')
  } else {
    await expect(nav.getByRole('button', { name: 'Menu' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  }
  await page.getByLabel('Search prayers and hymns').fill('assumpsit')
  await expect(page.getByText(/^1 match$/)).toBeVisible()
  await page.getByRole('link', { name: 'Puer natus in Bethlehem' }).click()
  await expect(page).toHaveURL(/\/latin\/puer-natus-in-bethlehem$/)

  const latin = page.getByText('Unde gaudet Jerusalem. Alleluia.')
  const english = page.getByText('Exult for joy, Jerusalem! Alleluia, Alleluia').first()
  await expect(latin.first()).toBeVisible()
  await expect(english).toBeVisible()

  await page.getByRole('button', { name: 'Hide English' }).click()
  await expect(page.getByText('Exult for joy, Jerusalem!')).toHaveCount(0)
  await expect(latin.first()).toBeVisible()
  await page.getByRole('button', { name: 'Show English of verse 1', exact: true }).click()
  await expect(english).toBeVisible()
  await page.getByRole('button', { name: 'Show all English' }).click()
  await expect(page.getByText('With an exultant heart,').first()).toBeVisible()
})

test('the Bible lists the books and reads a chapter, with previous and next, and remembers it', async ({
  page,
}) => {
  await page.goto('/')
  await (await openMainNav(page)).getByRole('link', { name: 'Bible' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'The Bible' })).toBeVisible()
  await expect(page.getByText(/^Continue reading/)).toHaveCount(0)
  await page.getByRole('link', { name: /^Lamentations/ }).click()
  await expect(page).toHaveURL(/\/bible\/lamentations$/)
  await page.getByRole('link', { name: 'Lamentations 5', exact: true }).click()
  await expect(page).toHaveURL(/\/bible\/lamentations\/5$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Lamentations 5' })).toBeVisible()
  await expect(
    page.getByText('Remember, O Lord, what is come upon us: consider and behold our reproach.'),
  ).toBeVisible()

  await page.getByRole('link', { name: 'Next: Baruch 1' }).click()
  await expect(page).toHaveURL(/\/bible\/baruch\/1$/)
  await page.getByRole('link', { name: 'Previous: Lamentations 5' }).click()
  await expect(page).toHaveURL(/\/bible\/lamentations\/5$/)

  await page.getByRole('link', { name: 'All books' }).click()
  await page.getByRole('link', { name: 'Continue reading Lamentations 5' }).click()
  await expect(page).toHaveURL(/\/bible\/lamentations\/5$/)
})

test('the readings card links each citation to the Douay–Rheims Bible', async ({ page }) => {
  // Palm Sunday 2027: Psalm 22 is Psalm 21 in the Douay–Rheims.
  await page.goto('/calendar/2027/03/21')
  const card = page.locator('section[aria-labelledby="readings"]')
  await expect(
    card.getByRole('link', { name: /^Read Isaiah 50:4-7 in the Douay–Rheims Bible/ }),
  ).toHaveAttribute('href', '/bible/isaiah/50#v4')
  const psalm = card.getByRole('link', {
    name: /^Read Psalm 22:8-9.* in the Douay–Rheims Bible \(Psalms 21\)$/,
  })
  await expect(psalm).toHaveAttribute('href', '/bible/psalms/21')
})

test('the daily quiz asks five questions, explains each, keeps the result and shares it', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.addInitScript(() => {
    const w = window as unknown as { shared: ShareData[] }
    w.shared = []
    Object.defineProperty(navigator, 'share', {
      value: async (data: ShareData) => void w.shared.push(data),
      configurable: true,
    })
  })
  await page.goto('/')
  await (await openMainNav(page)).getByRole('link', { name: 'Quizzes' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Daily Quiz' })).toBeVisible()
  await expect(page.getByText('Easy', { exact: false }).first()).toBeVisible()

  // An answered question stays answered after a reload: the quiz resumes at the next one.
  await page.locator('.card ul button').first().click()
  await expect(page.getByText(/^(Correct!|Not quite\.)/)).toBeVisible()
  await page.reload()
  await expect(page.getByText('Question 2 of 5')).toBeVisible()
  for (let i = 2; i <= 5; i++) {
    await expect(page.getByText(`Question ${i} of 5`)).toBeVisible()
    await page.locator('.card ul button').first().click()
    await expect(page.getByText(/^Source: /)).toBeVisible()
    await page.getByRole('button', { name: i < 5 ? 'Next question' : 'See my score' }).click()
  }

  const score = page.getByText(/^[0-5]\/5$/)
  await expect(score).toBeVisible()
  const got = (await score.textContent())!
  await expect(page.getByRole('region', { name: 'Your score' })).toContainText('Catholic Daily Hub')
  await expect(page.getByRole('heading', { name: 'Your answers' })).toBeVisible()

  await page.getByRole('button', { name: 'Copy link' }).click()
  await expect(page.getByText('Link copied! Paste it into a message.')).toBeVisible()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  // Only the link: its preview card shows the score, so no text goes with it.
  expect(copied).toMatch(/^https?:\/\/\S+\/quiz\/score\/\d{4}-\d{2}-\d{2}\/[01]{5}$/)
  expect(`${copied.slice(-5).replace(/0/g, '').length}/5`).toBe(got)

  await page.getByRole('button', { name: 'Share my score' }).click()
  const shared = await page.evaluate(() => (window as unknown as { shared: ShareData[] }).shared)
  expect(shared).toHaveLength(1)
  expect(shared[0].text).toBeUndefined()
  expect(shared[0].title).toBeUndefined()
  expect(shared[0].url).toMatch(/\/quiz\/score\/\d{4}-\d{2}-\d{2}\/[01]{5}$/)

  // One try a day: coming back shows the same result, not the questions.
  await page.reload()
  await expect(page.getByText(got, { exact: true })).toBeVisible()
  await expect(page.getByText(/^Question \d of 5$/)).toHaveCount(0)
})

test('a shared quiz result has its own page and preview, kept out of search', async ({
  page,
  request,
}) => {
  await page.goto('/quiz/score/2026-12-19/11011')
  await expect(page.getByRole('heading', { level: 1, name: '4/5' })).toBeVisible()
  await expect(page.getByText('Saturday, December 19, 2026')).toBeVisible()
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    '4/5 on the Daily Catholic Quiz',
  )
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    /\/quiz\/score\/2026-12-19\/11011\/opengraph-image/,
  )
  await page.getByRole('link', { name: 'Take today’s quiz' }).click()
  await expect(page).toHaveURL(/\/quiz$/)

  const image = await request.get('/quiz/score/2026-12-19/11011/opengraph-image')
  expect(image.status()).toBe(200)
  expect(image.headers()['content-type']).toContain('image/png')
  expect((await request.get('/quiz/score/2026-12-19/abc')).status()).toBe(404)
  expect((await request.get('/quiz/score/2026-02-30/11111')).status()).toBe(404)
})

test('the daily quiz never sends answers to the browser before they are checked', async ({
  request,
}) => {
  const html = await (await request.get('/quiz')).text()
  expect(html).not.toMatch(/"(explanation|answer)"\s*:/)
  expect(html).not.toContain('Source:')
})

test('install page explains adding the app on iPhone and Android', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Add to your home screen' }).click()
  await expect(page).toHaveURL(/\/install$/)
  await expect(page.getByRole('heading', { level: 2, name: 'iPhone and iPad' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Android' })).toBeVisible()
  await expect(page.getByText('Add to Home Screen').first()).toBeVisible()
})

import { test, expect } from '@playwright/test'
import { openApp, setWeather, shot } from './helpers.js'

const POSTER_EVENT = {
  items: [{ eventName: 'Gamers Meetup', venue: '6307', date: new Date(Date.now() + 864e5).toISOString().slice(0, 10), time: '18:00', building: 'Building 6A', level: 3, lat: 3.063802, lng: 101.600332, resolved: true }],
  unresolved: [],
  trace: [],
  needsClarification: false,
}

const PASTE = 'FIT1045 Lecture Monday 11:00-13:00 6307\nFIT1050 Tutorial Tuesday 14:00-16:00 6304'

async function pasteTimetable(page) {
  await page.getByRole('button', { name: /Snap timetable/ }).click()
  await page.getByRole('button', { name: 'Timetable', exact: true }).click()
  const sheet = page.getByRole('region', { name: 'Add your timetable' })
  await expect(sheet).toBeVisible()
  await page.getByRole('button', { name: 'Paste' }).click()
  await page.getByLabel('Timetable text').fill(PASTE)
  await shot(page, 'snap-paste')
  await page.getByRole('button', { name: 'Read timetable' }).click()
  await expect(page.getByRole('list', { name: 'Upcoming' })).toBeVisible({ timeout: 30000 })
}

test('Snap Timetable step has Photo / Upload / Paste', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: /Snap timetable/ }).click()
  await page.getByRole('button', { name: 'Timetable', exact: true }).click()
  const sheet = page.getByRole('region', { name: 'Add your timetable' })
  await expect(sheet).toBeVisible()
  for (const b of ['Photo', 'Upload', 'Paste']) await expect(sheet.getByRole('button', { name: b })).toBeVisible()
  await expect(sheet.getByRole('button')).toHaveCount(5) // + back, close
  await page.waitForTimeout(600)
  await shot(page, 'snap-sheet')
})

test('Snap paste -> classes in Upcoming -> tap row routes', async ({ page }) => {
  const errors = await openApp(page)
  await pasteTimetable(page)
  await page.waitForTimeout(700)
  await shot(page, 'upcoming-after-paste')
  await expect(page.getByRole('list', { name: 'Upcoming' })).toContainText('FIT')
  await page.waitForTimeout(2000) // list auto-collapses
  // The prepared week's next class can be days away, which shows its start instead.
  await expect(page.getByRole('button', { name: /^Next up: .*(Leave|Starts)/ })).toBeVisible()
  await shot(page, 'topbar-next-class')
  await page.getByRole('button', { name: /^Classes/ }).click()
  const list = page.getByRole('list', { name: 'Upcoming' })
  await expect(list).toBeVisible()
  await list.getByRole('listitem').filter({ hasText: 'FIT' }).first().click({ force: true })
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
  await page.waitForTimeout(2000)
  await shot(page, 'upcoming-row-compare')
  expect(errors).toEqual([])
})

test('Snap upload screenshot -> classes appear', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: /Snap timetable/ }).click()
  await page.getByRole('button', { name: 'Timetable', exact: true }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Upload' }).click()
  await (await chooser).setFiles('e2e/fixtures/timetable.png')
  await expect(page.getByRole('list', { name: 'Upcoming' })).toContainText('FIT', { timeout: 30000 })
})

test('Upcoming closes by chip, swipe and map tap', async ({ page }) => {
  await openApp(page)
  await pasteTimetable(page)
  await page.waitForTimeout(2600)
  const chip = page.getByRole('button', { name: /^Classes/ })
  const list = page.getByRole('list', { name: 'Upcoming' })
  await chip.click(); await expect(list).toBeVisible()
  await chip.click(); await expect(list).toBeHidden()
  await chip.click(); await expect(list).toBeVisible()
  // Tap the map just above the dock.
  await page.mouse.click(200, page.viewportSize().height - 140); await expect(list).toBeHidden()
  await chip.click(); await expect(list).toBeVisible()
  const box = await list.boundingBox()
  await page.mouse.move(box.x + 100, box.y + box.height - 10)
  await page.mouse.down(); await page.mouse.move(box.x + 100, box.y + box.height - 120, { steps: 8 }); await page.mouse.up()
  await expect(list).toBeHidden()
})

test('Where am I: GPS on campus -> dot + toast', async ({ page }) => {
  await openApp(page)
  // The locate button hides while a sheet is open (Demo mode lands on Route compare).
  await page.getByRole('button', { name: 'Close route options' }).click({ force: true })
  await page.getByRole('button', { name: /Where am I/ }).click()
  await expect(page.getByText(/You're near/)).toBeVisible()
  await shot(page, 'locate-gps')
})

test.describe('GPS denied', () => {
  test.use({ permissions: [] })
  // GPS only exists in User mode; Demo mode uses a simulated position.
  test('Where am I: denied -> picker with photo option', async ({ page }) => {
    await openApp(page, { mode: 'user' })
    await expect(page.getByRole('region', { name: "What's in the photo?" })).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).first().click()
    await page.getByRole('button', { name: /Where am I/ }).click()
    await expect(page.getByText(/Where are you/)).toBeVisible({ timeout: 15000 })
    await page.waitForTimeout(600)
    await shot(page, 'locate-picker')
  })
})

test('Ask by text (no mic): Library question ends on Route compare', async ({ page }) => {
  const errors = await openApp(page)
  await setWeather(page, 'Rain')
  await page.evaluate(() => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition })
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await expect(page.getByLabel('Ask a question')).toBeVisible()
  await shot(page, 'ask-type')
  await page.getByLabel('Ask a question').fill('Hujan, from Aud 2 how to go Library tak basah?')
  await page.getByRole('button', { name: 'Send question' }).click()
  await page.getByRole('button', { name: /Find route/ }).click()
  const compare = page.getByRole('region', { name: 'Compare routes' })
  await expect(compare).toBeVisible({ timeout: 30000 })
  await page.waitForTimeout(2500)
  await expect(compare).toContainText('0 m open')
  await expect(page.getByRole('button', { name: 'Read reply aloud' })).toBeVisible()
  await shot(page, 'ask-compare')
  expect(errors).toEqual([])
})

test('Ask chip without a start uses GPS', async ({ page }) => {
  await openApp(page)
  await page.evaluate(() => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition })
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await page.getByRole('button', { name: 'Hujan, how to go Library tak basah?' }).click()
  await page.getByRole('button', { name: /Find route/ }).click()
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
})

test('Weather: Clear / Rain / Haze change the recommendation; radar only in rain', async ({ page }) => {
  const radar = []
  const errors = await openApp(page)
  page.on('request', (r) => r.url().includes('rainviewer') && radar.push(r.url()))
  await setWeather(page, 'Clear')
  await page.getByRole('button', { name: /Search campus/ }).click()
  await page.getByRole('button', { name: /^From:/ }).click()
  await page.getByLabel('Filter places').fill('Auditorium 2'); await page.locator('div.overflow-y-auto > button').first().click({ force: true })
  await page.getByLabel('Filter places').fill('Library'); await page.locator('div.overflow-y-auto > button').first().click({ force: true })
  await page.getByRole('button', { name: /Find route/ }).click()
  const compare = page.getByRole('region', { name: 'Compare routes' })
  await expect(compare).toBeVisible({ timeout: 30000 })
  await expect(page.getByRole('button', { name: /Fastest/ })).toContainText('Recommended')
  await shot(page, 'weather-clear')
  expect(radar.length).toBe(0)
  for (const w of ['Rain', 'Haze', 'Hot']) {
    await setWeather(page, w)
    await page.waitForTimeout(2500)
    await shot(page, `weather-${w.toLowerCase()}`)
    await expect(page.getByRole('button', { name: /Covered/ })).toContainText('Recommended')
    if (w === 'Rain') expect(radar.length).toBeGreaterThan(0)
  }
  expect(errors).toEqual([])
})

test('Events: pin -> card -> Route', async ({ page }) => {
  await openApp(page)
  // Demo mode lands on Route compare; event pins show once it is closed.
  await page.getByRole('button', { name: 'Close route options' }).click({ force: true })
  const pin = page.locator('.maplibregl-marker').filter({ has: page.locator('text=star') }).first()
  await expect(pin).toBeVisible()
  await pin.dispatchEvent('click') // the pin may sit under the locate button
  await page.waitForTimeout(600)
  await shot(page, 'event-card')
  await page.getByRole('button', { name: /Route/ }).first().click({ force: true })
  await expect(page.getByRole('region', { name: 'Compare routes' }).or(page.getByText(/Where are you|already at/))).toBeVisible({ timeout: 30000 })
  await page.waitForTimeout(1500)
  await shot(page, 'event-route')
})

test('Visual: touch targets >= 44 px, icon gap 8 px', async ({ page }) => {
  await openApp(page)
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .filter((b) => b.offsetParent)
      .map((b) => ({ n: b.getAttribute('aria-label') ?? b.innerText.trim(), r: b.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 44 || r.height < 44)
      .map(({ n, r }) => `${n} ${Math.round(r.width)}x${Math.round(r.height)}`),
  )
  expect(small).toEqual([])
  const gap = await page.evaluate(() => getComputedStyle(document.querySelector('header button')).columnGap)
  expect(gap).toBe('8px')
})

test('Upcoming with events only offers Add your timetable', async ({ page }) => {
  // User mode starts with no timetable (Demo mode has the sample week).
  await openApp(page, { mode: 'user' })
  await expect(page.getByRole('region', { name: "What's in the photo?" })).toBeVisible()
  await page.getByRole('button', { name: /^Classes|Add your timetable/ }).click()
  await page.getByRole('button', { name: 'Add your timetable' }).click({ force: true })
  await expect(page.getByRole('region', { name: "What's in the photo?" })).toBeVisible()
})

test('Event poster from Upcoming -> pin -> Route compare', async ({ page }) => {
  const errors = await openApp(page)
  // The real /event saves to the backend's store; keep test runs from adding events.
  await page.route((u) => new URL(u).pathname === '/event', (r) => r.fulfill({ json: POSTER_EVENT }))
  await setWeather(page, 'Rain')
  await page.getByRole('button', { name: /^Classes|Add your timetable/ }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Add event poster' }).click({ force: true })
  await (await chooser).setFiles('e2e/fixtures/timetable.png')
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
  await page.waitForTimeout(2500)
  await shot(page, 'event-poster-route')
  expect(errors).toEqual([])
})

const SPOT = { position: { lat: 3.06417, lng: 101.59996, level: 1, description: 'Outside Auditorium 2' }, candidates: [], trace: [] }

test('Snap asks what is in the photo: timetable, event poster or where I am', async ({ page }) => {
  const errors = await openApp(page)
  const hits = []
  const mock = (path, json) => page.route((u) => new URL(u).pathname === path, (r) => { hits.push(path); return r.fulfill({ json }) })
  await mock('/event', POSTER_EVENT)
  await mock('/snap', SPOT)
  const open = () => page.getByRole('button', { name: /Snap timetable/ }).click()
  const sheet = page.getByRole('region', { name: "What's in the photo?" })
  const pick = async (name) => {
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name, exact: true }).click()
    await (await chooser).setFiles('e2e/fixtures/timetable.png')
  }

  await open()
  for (const b of ['Timetable', 'Event poster', 'Where I am']) await expect(sheet.getByRole('button', { name: b, exact: true })).toBeVisible()
  await expect(sheet.getByRole('button')).toHaveCount(4) // + close
  await page.waitForTimeout(600)
  const box = await sheet.boundingBox()
  expect(box.height).toBeLessThan(page.viewportSize().height / 2)
  await shot(page, 'snap-choices')

  await page.getByRole('button', { name: 'Where I am', exact: true }).click()
  const locate = page.getByRole('region', { name: 'Where I am' })
  await expect(locate).toContainText('Show a room sign or a landmark')
  await expect(locate.getByRole('button', { name: 'Photo' })).toBeVisible()
  await page.waitForTimeout(600)
  await shot(page, 'snap-locate')
  await pick('Upload')
  await expect(locate).toBeHidden()
  await expect.poll(() => hits).toEqual(['/snap'])

  await open()
  await page.getByRole('button', { name: 'Event poster', exact: true }).click()
  const poster = page.getByRole('region', { name: 'Add event poster' })
  await expect(poster.getByRole('button', { name: 'Photo' })).toBeVisible()
  await page.waitForTimeout(600)
  await shot(page, 'snap-poster')
  await pick('Upload')
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
  expect(hits).toEqual(['/snap', '/event'])
  expect(errors).toEqual([])
})

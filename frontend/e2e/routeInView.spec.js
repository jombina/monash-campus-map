import { test, expect } from '@playwright/test'
import { openApp, setWeather } from './helpers.js'

const POSTER_EVENT = {
  items: [{ eventName: 'Gamers Meetup', venue: '6307', date: new Date(Date.now() + 864e5).toISOString().slice(0, 10), time: '18:00', building: 'Building 6A', level: 3, lat: 3.063802, lng: 101.600332, resolved: true }],
  unresolved: [],
  trace: [],
  needsClarification: false,
}

// Every step dot of the found route sits inside the map area the sheet leaves open.
async function stepsInView(page) {
  const top = (await page.getByRole('region', { name: 'Compare routes' }).boundingBox()).y
  return page.evaluate((sheetTop) => {
    const sheet = { top: sheetTop }
    const dots = [...document.querySelectorAll('.step-dot')].map((d) => d.getBoundingClientRect())
    const out = dots.filter((r) => r.left + r.width / 2 < 0 || r.left + r.width / 2 > innerWidth || r.top + r.height / 2 < 0 || r.top + r.height / 2 > sheet.top)
    return { total: dots.length, out: out.length }
  }, top)
}

test('Event poster -> Route compare: the whole route is in view', async ({ page }) => {
  await openApp(page)
  await page.route((u) => new URL(u).pathname === '/event', (r) => r.fulfill({ json: POSTER_EVENT }))
  await setWeather(page, 'Rain')
  await page.getByRole('button', { name: /^Classes|Add your timetable/ }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Add event poster' }).click({ force: true })
  await (await chooser).setFiles('e2e/fixtures/timetable.png')
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
  await page.waitForTimeout(2500)
  const r = await stepsInView(page)
  expect(r.total).toBeGreaterThan(1)
  expect(r.out).toBe(0)
})

test('Event poster, then Find route: the map moves to the new route', async ({ page }) => {
  await openApp(page)
  await page.route((u) => new URL(u).pathname === '/event', (r) => r.fulfill({ json: POSTER_EVENT }))
  await setWeather(page, 'Rain')
  await page.getByRole('button', { name: /^Classes|Add your timetable/ }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Add event poster' }).click({ force: true })
  await (await chooser).setFiles('e2e/fixtures/timetable.png')
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: /Search campus/ }).click({ force: true })
  await page.getByRole('button', { name: /^From:/ }).click()
  await page.getByLabel('Filter places').fill('Auditorium 2'); await page.locator('div.overflow-y-auto > button').first().click({ force: true })
  await page.getByLabel('Filter places').fill('Library'); await page.locator('div.overflow-y-auto > button').first().click({ force: true })
  await page.getByRole('button', { name: /Find route/ }).click()
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
  await page.waitForTimeout(2500)
  const r = await stepsInView(page)
  expect(r.total).toBeGreaterThan(1)
  expect(r.out).toBe(0)
})

test('Event pin, then Find route: the route is in view', async ({ page }) => {
  await openApp(page)
  const pin = page.locator('.maplibregl-marker').filter({ has: page.locator('text=star') }).first()
  await pin.dispatchEvent('click')
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: /Search campus/ }).click({ force: true })
  await page.getByRole('button', { name: /^From:/ }).click()
  await page.getByLabel('Filter places').fill('Auditorium 2'); await page.locator('div.overflow-y-auto > button').first().click({ force: true })
  await page.getByLabel('Filter places').fill('Library'); await page.locator('div.overflow-y-auto > button').first().click({ force: true })
  await page.getByRole('button', { name: /Find route/ }).click()
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
  await page.waitForTimeout(2500)
  const r = await stepsInView(page)
  expect(r.total).toBeGreaterThan(1)
  expect(r.out).toBe(0)
})

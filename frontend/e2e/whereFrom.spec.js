import { test, expect } from '@playwright/test'
import { openApp, setWeather, routeVia, shot, addLibraryClass } from './helpers.js'
import { sampleRouteFor } from '../src/data/sampleRoutes.js'

// Journeys from where the user really is: "Your location" (A05), a weather
// change on an open Library trip (A06), a Where I am photo (A07), and the
// next-class card timed from that trip (A01). /route answers from the
// bundled routes; /snap is mocked, so no ILMU call is made.
const AUD2_SNAP = { position: { lat: 3.06417, lng: 101.59996, level: 1, description: 'At Auditorium 2' }, candidates: [], trace: [], source: 'prepared' }
const LIB_SNAP = { position: { lat: 3.064174, lng: 101.600347, level: 3, description: 'Library Entrance, Level 3' }, candidates: [], trace: [], source: 'prepared' }

async function mockRoute(page, asked = []) {
  await page.route((u) => new URL(u).pathname === '/route', (r) => {
    const q = new URL(r.request().url()).searchParams
    asked.push(`${q.get('from')}>${q.get('to')}`)
    const hit = sampleRouteFor(q.get('from'), q.get('to'))
    return hit ? r.fulfill({ json: hit }) : r.fulfill({ status: 404, json: { ok: false } })
  })
  return asked
}

async function wherePhoto(page, name, answer) {
  await page.context().route((u) => new URL(u).pathname === '/snap', (r) => r.fulfill({ json: answer }))
  await page.getByRole('button', { name: /^Snap/ }).first().click()
  await page.getByRole('button', { name: 'Where I am' }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Upload' }).click()
  await (await chooser).setFiles({ name, mimeType: 'image/jpeg', buffer: Buffer.from(name) })
}

test('A05: From "Your location" finds a route from the nearest place', async ({ page }) => {
  const asked = await mockRoute(page)
  await openApp(page, { mode: 'user' })
  await page.getByRole('button', { name: 'Close' }).first().click({ force: true })
  await page.getByRole('button', { name: /Search campus/ }).click()
  await expect(page.getByRole('button', { name: /^From: Your location/ })).toBeVisible()
  await page.getByLabel('Filter places').fill('6307')
  await page.locator('div.overflow-y-auto > button').first().click({ force: true })
  await page.getByRole('button', { name: /Find route/ }).click()
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible()
  expect(asked.some((a) => a.startsWith('1000776049>'))).toBe(true)
  expect(asked.some((a) => a.startsWith('undefined') || a.startsWith('null>'))).toBe(false)
  await shot(page, 'A05-your-location-route')
})

test('A06: Clear -> Rain on an open Library trip keeps the Library, Covered 0 m open', async ({ page }) => {
  const asked = await mockRoute(page)
  await openApp(page, { mode: 'user' })
  await page.getByRole('button', { name: 'Close' }).first().click({ force: true })
  await setWeather(page, 'Clear')
  await routeVia(page, 'Auditorium 2', 'Library')
  const compare = page.getByRole('region', { name: 'Compare routes' })
  await expect(compare).not.toContainText('Library entrance')
  await setWeather(page, 'Rain')
  await expect(compare).not.toContainText('Library entrance', { timeout: 3000 })
  await expect(compare).toContainText('0 m open')
  expect(asked).toContain('1000776049>1000774330')
  await shot(page, 'A06-rain-reroute')
})

test('A07 + A01: Where I am at Auditorium 2 says so, reopens Route compare and the card matches it', async ({ page }) => {
  await page.route((u) => new URL(u).pathname === '/route', (r) => r.abort())
  await openApp(page)
  await addLibraryClass(page)
  await setWeather(page, 'Rain')
  await wherePhoto(page, 'aud2_IMG_2032.jpg', AUD2_SNAP)
  await expect(page.getByText('Outside Auditorium 2')).toBeVisible()
  const compare = page.getByRole('region', { name: 'Compare routes' })
  await expect(compare).toBeVisible()
  await expect(compare).toContainText('Library')
  await shot(page, 'A07-where-aud2')
  const covered = await compare.getByRole('button', { name: /Covered/ }).innerText()
  const min = covered.match(/(\d+) min/)[1]
  await expect(page.locator('.next-up')).toContainText(`covered ${min} min`)
})

test('A07: Where I am at the Library Level 3 entrance says so', async ({ page }) => {
  await page.route((u) => new URL(u).pathname === '/route', (r) => r.abort())
  await openApp(page)
  await wherePhoto(page, 'library_L3_entrance.jpg', LIB_SNAP)
  await expect(page.getByText('Outside Library Entrance, Level 3')).toBeVisible()
  await shot(page, 'A07-where-library-l3')
})

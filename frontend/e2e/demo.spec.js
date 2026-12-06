import { test, expect } from '@playwright/test'
import { openApp, dismissTips, routeVia, shot, setWeather } from './helpers.js'


// Demo mode works with /route unreachable: every bundled pair is answered
// from the app itself.
async function blockRoute(page) {
  const calls = []
  await page.route((u) => new URL(u).pathname === '/route', (r) => {
    calls.push(r.request().url())
    return r.abort()
  })
  return calls
}

const BUNDLED = [
  ['Auditorium 2', 'Library', 'aud2-library', /0 m open/],
  ['Auditorium 2', '6307', 'aud2-6307', /m open/],
  ['Auditorium 2', 'Mind Link', 'aud2-mindlink', /m open/],
  ['Lecture Theatre 4108', 'Library', 'b4-library', /m open/],
]

for (const [from, to, name, expected] of BUNDLED) {
  test(`bundled route ${name} works offline`, async ({ page }) => {
    const calls = await blockRoute(page)
    const errors = await openApp(page)
    await routeVia(page, from, to)
    const compare = page.getByRole('region', { name: 'Compare routes' })
    await expect(compare).toBeVisible()
    await expect(compare).toContainText(expected)
    await page.waitForTimeout(1800)
    await shot(page, `demo-route-${name}`)
    expect(calls).toEqual([])
    expect(errors.filter((e) => !e.includes('net::'))).toEqual([])
  })
}

test('bundled route canteen-6307 works offline and never says the room number', async ({ page }) => {
  const calls = await blockRoute(page)
  const errors = await openApp(page)
  await routeVia(page, 'Canteen', '6307')
  const compare = page.getByRole('region', { name: 'Compare routes' })
  await expect(compare).toBeVisible()
  await expect(compare).toContainText(/m open/)
  expect(calls).toEqual([])
  // Steps name the Canteen by its display name, never its routing room.
  await page.getByRole('button', { name: /Fastest/ }).click({ force: true })
  const steps = page.getByRole('region', { name: 'Route steps' })
  await expect(steps).toContainText('Leave Canteen')
  await expect(steps).not.toContainText('6106')
  await page.waitForTimeout(1800)
  await shot(page, 'demo-route-canteen-6307')
  expect(errors.filter((e) => !e.includes('net::'))).toEqual([])
})

test('Clear routes to the Library Level 1 entrance, Rain back to Level 3', async ({ page }) => {
  const calls = await blockRoute(page)
  const errors = await openApp(page)
  await setWeather(page, 'Clear')
  await routeVia(page, 'Mind Link', 'Library')
  const compare = page.getByRole('region', { name: 'Compare routes' })
  await expect(compare).toBeVisible()
  await expect(compare).toContainText('Library entrance')
  await expect(compare).not.toContainText('Library entrance · L1 · Library')
  await page.waitForTimeout(1800)
  await shot(page, 'demo-route-library-l1-clear')
  // The same walk in Rain arrives on Level 3 via the bridge.
  await setWeather(page, 'Rain')
  await routeVia(page, 'Mind Link', 'Library')
  await expect(compare).toContainText('Library')
  await page.waitForTimeout(1800)
  await shot(page, 'demo-route-library-l3-rain')
  expect(calls).toEqual([])
  expect(errors.filter((e) => !e.includes('net::'))).toEqual([])
})

test('Demo pickers offer only the seven offline places', async ({ page }) => {
  const calls = await blockRoute(page)
  const errors = await openApp(page)
  await page.getByRole('button', { name: /Search campus/ }).click()
  const list = page.getByRole('region', { name: 'Search from and to' }).locator('div.overflow-y-auto > button')
  await expect(list).toHaveCount(9) // seven places plus the two Library entrances
  await expect(page.getByRole('region', { name: 'Search from and to' })).toContainText('Canteen')
  expect(calls).toEqual([])
  expect(errors.filter((e) => !e.includes('net::'))).toEqual([])
})

test('Sample week: each class away from Aud 2 opens its route offline', async ({ page }) => {
  const calls = await blockRoute(page)
  await page.route((u) => new URL(u).pathname === '/timetable', (r) => r.abort())
  await openApp(page)
  await page.getByRole('button', { name: 'Snap timetable or location' }).click()
  await page.getByRole('button', { name: 'Timetable', exact: true }).click()
  await page.getByRole('button', { name: /^Sample:/ }).click()
  await page.getByRole('button', { name: 'Use this photo' }).click()
  const list = page.getByRole('list', { name: 'Upcoming' })
  await expect(list).toBeHidden({ timeout: 5000 })
  for (const unit of ['Study slot', 'FIT1047', 'FIT1050', 'MAT1830']) {
    await page.getByRole('button', { name: 'Close route options' }).click({ force: true }).catch(() => {})
    await page.locator('header button[aria-expanded]').click()
    await expect(list).toBeVisible()
    await list.getByRole('listitem').filter({ hasText: unit }).first().click({ force: true })
    await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible()
    await page.waitForTimeout(1500)
    await shot(page, `demo-class-${unit.replace(' ', '-').toLowerCase()}`)
  }
  expect(calls).toEqual([])
})

test('First visit: help, then a clean map with no tour hints', async ({ page }) => {
  await blockRoute(page)
  await openApp(page, { tour: true })
  await dismissTips(page)
  await page.waitForTimeout(2500)
  await expect(page.getByRole('dialog', { name: 'Tip' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Compare routes' })).toHaveCount(0)
  await shot(page, 'demo-first-visit')
})

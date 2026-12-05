import { test, expect } from '@playwright/test'
import { openApp, setWeather, shot, overlaps, pinsInView } from './helpers.js'

test('Top bar: three buttons, badge clear of every text, next-up card opens its route', async ({ page }) => {
  const errors = await openApp(page)
  const bar = page.locator('header')
  await expect(bar.getByRole('button')).toHaveCount(3)
  const card = page.getByRole('button', { name: /^Next up:/ })
  await expect(card).toContainText('FIT1045 · Library')
  await expect(card).toContainText(/Leave \d{1,2}:\d{2} · covered \d+ min/)
  await expect(card).toContainText('Take the Level 3 bridge, 0 m in the sun')
  const badge = bar.locator('.count-badge')
  for (const w of ['Clear', 'Rain', 'Haze', 'Hot']) {
    await setWeather(page, w)
    await page.waitForTimeout(400)
    const b = await badge.boundingBox()
    for (const other of [bar.getByRole('button', { name: /^Weather:/ }).locator('span').last(), bar.getByRole('button', { name: 'Search campus' }), card]) {
      expect(overlaps(b, await other.boundingBox())).toBe(false)
    }
    // Next-up text is never clipped.
    const clipped = await card.evaluate((el) => [...el.querySelectorAll('span')].some((s) => s.scrollWidth > s.clientWidth + 1 && getComputedStyle(s).whiteSpace === 'nowrap'))
    expect(clipped).toBe(false)
    await shot(page, `layout-top-${w.toLowerCase()}`)
  }
  await pinsInView(page)
  await page.getByRole('button', { name: 'Close route options' }).click({ force: true })
  await card.click()
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible()
  expect(errors).toEqual([])
})

test('Locate button hides while the classes list is open', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: 'Close route options' }).click({ force: true })
  const locate = page.getByRole('button', { name: /Where am I/ })
  await expect(locate).toBeVisible()
  await page.getByRole('button', { name: /^Classes/ }).click()
  const list = page.getByRole('list', { name: 'Upcoming' })
  await expect(list).toBeVisible()
  await expect(locate).toBeHidden()
  await shot(page, 'layout-list-open')
})

test('User mode: weather line merges into the card; mode pill is small', async ({ page }) => {
  await openApp(page, { mode: 'user' })
  await page.getByRole('button', { name: 'Close' }).first().click()
  await expect(page.getByText('Feels like 36°C, stay under cover')).toBeVisible()
  const pill = await page.getByRole('button', { name: /Switch mode \(User · Live\)/ }).boundingBox()
  expect(pill.width).toBeLessThanOrEqual(56)
  await shot(page, 'layout-user')
})

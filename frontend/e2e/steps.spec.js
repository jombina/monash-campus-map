import { test, expect } from '@playwright/test'
import { openApp, setWeather, routeVia, shot, overlaps } from './helpers.js'

// The step sheet shows every walking step as a short numbered row ("1.",
// "2.", ...) in a list that caps its height and scrolls inside, so the sheet
// never grows over the route line or pins and the map camera keeps its open
// space — even at the small phone size (360x740) where an oversized sheet
// once left the camera no area and crashed the app.
test('Steps: numbered rows, list capped, sheet clear of the HUD and the map open area', async ({ page }) => {
  const errors = await openApp(page)
  await setWeather(page, 'Rain')
  await routeVia(page, 'Auditorium 2', 'Library')
  const compare = page.getByRole('region', { name: 'Compare routes' })
  await expect(compare).toBeVisible({ timeout: 30000 })
  await page.waitForTimeout(1500)
  const card = (await page.getByRole('button', { name: /Covered/ }).count()) ? /Covered/ : /Fastest/
  await page.getByRole('button', { name: card }).click({ force: true })

  const sheet = page.getByRole('region', { name: 'Route steps' })
  await expect(sheet).toBeVisible({ timeout: 15000 })
  await expect(sheet.getByRole('list', { name: 'Walking steps' })).toBeVisible()
  // Short number prefix per row, never "Step 1".
  const rows = sheet.getByRole('list', { name: 'Walking steps' }).getByRole('listitem')
  const count = await rows.count()
  expect(count).toBeGreaterThanOrEqual(2)
  for (let i = 0; i < count; i++) {
    await expect(rows.nth(i)).toHaveText(new RegExp(`^\\s*${i + 1}\\.`))
  }
  await expect(sheet).toContainText('Step 1 of')

  // The list scrolls inside instead of growing the sheet.
  const list = sheet.getByRole('list', { name: 'Walking steps' })
  const listBox = await list.boundingBox()
  if (count >= 4) {
    const scrollable = await list.evaluate((el) => el.scrollHeight > el.clientHeight)
    expect(scrollable).toBe(true)
    expect(Math.round(listBox.height)).toBeLessThanOrEqual(168)
  }

  // Keep the current row in view as the walk advances (stop before arrival).
  for (let i = 0; i < Math.min(count - 2, 3); i++) {
    await page.getByRole('button', { name: `Mark step ${i + 1} done` }).click({ force: true })
    await page.waitForTimeout(250)
  }
  const inView = await list.evaluate(
    (el) => [...el.children].every((c) => {
      if (c.getAttribute('aria-current') !== 'true') return true
      const r = c.getBoundingClientRect()
      return r.top >= el.getBoundingClientRect().top && r.bottom <= el.getBoundingClientRect().bottom + 1
    }),
  )
  expect(inView).toBe(true)

  // The sheet fits the screen, stays clear of the top HUD, and the camera
  // keeps open space between it and the dock: the route pins stay in it.
  const { width, height } = page.viewportSize()
  const sheetBox = await sheet.boundingBox()
  expect(sheetBox.x).toBeGreaterThanOrEqual(0)
  expect(sheetBox.y).toBeGreaterThanOrEqual(0)
  expect(sheetBox.x + sheetBox.width).toBeLessThanOrEqual(width)
  expect(sheetBox.y + sheetBox.height).toBeLessThanOrEqual(height)
  const hud = await page.locator('header').boundingBox()
  expect(overlaps(sheetBox, hud)).toBe(false)
  const dock = await page.getByRole('button', { name: 'Ask voice assistant' }).boundingBox()
  expect(sheetBox.y + sheetBox.height).toBeLessThanOrEqual(dock.y + 2)
  await page.waitForTimeout(2200) // camera fly settles
  const pins = page.locator('.maplibregl-marker').filter({ has: page.locator('div[style*="FF8A7A"]') })
  const pinCount = await pins.count()
  expect(pinCount).toBeGreaterThanOrEqual(1)
  for (let i = 0; i < pinCount; i++) {
    const b = await pins.nth(i).boundingBox()
    if (!b) continue
    const cy = b.y + b.height / 2
    expect(cy).toBeGreaterThan(hud.y + hud.height)
    expect(cy).toBeLessThan(sheetBox.y)
  }
  await page.waitForTimeout(300)
  await shot(page, 'steps-numbered')
  expect(errors).toEqual([])
})

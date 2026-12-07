import { test, expect } from '@playwright/test'
import { openApp, setWeather, routeVia, shot, overlaps } from './helpers.js'

// The step sheet shows ONE step at a time: the current row, numbered "1.",
// "2.", ... Confirming pops the next step, Back returns to the previous one,
// so the sheet stays short and the map camera keeps its open space, even at
// the small phone size (360x740) where an oversized sheet once crashed it.
test('Steps: one numbered step at a time, confirm and back, sheet clear of the HUD and the map open area', async ({ page }) => {
  const errors = await openApp(page)
  await setWeather(page, 'Rain')
  await routeVia(page, 'Auditorium 2', 'Library')
  const compare = page.getByRole('region', { name: 'Compare routes' })
  await expect(compare).toBeVisible({ timeout: 30000 })
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: /Covered/ }).click({ force: true })

  const sheet = page.getByRole('region', { name: 'Route steps' })
  await expect(sheet).toBeVisible({ timeout: 15000 })
  const rows = sheet.getByRole('list', { name: 'Walking steps' }).getByRole('listitem')
  // Aud 2 -> Library, covered: 7 steps, shown one by one.
  await expect(sheet).toContainText('Step 1 of 7')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toHaveText(/^\s*1\./)
  await expect(rows.first()).toHaveAttribute('aria-current', 'true')
  const back = page.getByRole('button', { name: 'Back to previous step' })
  await expect(back).toBeDisabled()

  const first = await rows.first().innerText()
  await page.getByRole('button', { name: 'Confirm step 1 done' }).click({ force: true })
  await expect(sheet).toContainText('Step 2 of 7')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toHaveText(/^\s*2\./)
  expect(await rows.first().innerText()).not.toBe(first)
  await back.click({ force: true })
  await expect(sheet).toContainText('Step 1 of 7')
  await expect.poll(() => rows.first().innerText()).toBe(first)

  for (let i = 1; i <= 3; i++) {
    await page.getByRole('button', { name: `Confirm step ${i} done` }).click({ force: true })
    await expect(sheet).toContainText(`Step ${i + 1} of 7`)
    await expect(rows).toHaveCount(1)
  }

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

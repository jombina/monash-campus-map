import { test, expect } from '@playwright/test'
import { openApp, setWeather, routeVia, shot } from './helpers.js'

// Covered Auditorium 2 <-> Library, walked on site: every step's text fits
// its box and the map moves on every step (the dot runs along that step's
// leg, or pulses at the lift); the arrival shows "You're here!".

const ROUTES = [
  ['Auditorium 2', 'Library', 'aud2-library', 7],
  ['Library', 'Auditorium 2', 'library-aud2', 8],
]

for (const [from, to, name, count] of ROUTES) {
  test(`covered ${from} -> ${to}: each step fits and moves`, async ({ page }) => {
    await openApp(page)
    await setWeather(page, 'Hot')
    await routeVia(page, from, to)
    await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
    await page.getByRole('button', { name: /Covered/ }).click({ force: true })
    const sheet = page.getByRole('region', { name: 'Route steps' })
    await expect(sheet).toContainText(`Step 1 of ${count}`, { timeout: 15000 })
    const map = page.locator('canvas').first()

    for (let i = 1; i < count; i++) {
      await expect(sheet).toContainText(`Step ${i} of ${count}`)
      await page.waitForTimeout(1500)
      const title = sheet.locator('.step-title')
      const fits = await title.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1)
      expect(fits, `step ${i} text fits`).toBe(true)
      const box = await sheet.boundingBox()
      expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize().height)
      const a = await map.screenshot()
      await page.waitForTimeout(500)
      const b = await map.screenshot()
      expect(a.equals(b), `step ${i} map moves`).toBe(false)
      await shot(page, `${name}-step${i}`)
      await page.getByRole('button', { name: `Confirm step ${i} done` }).click()
    }
    // The last step is the arrival: the dot rests at the destination.
    await expect(sheet).toContainText("You're here!")
    await page.waitForTimeout(1500)
    await shot(page, `${name}-step${count}`)
  })
}

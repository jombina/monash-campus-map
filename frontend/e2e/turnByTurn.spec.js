import { test, expect } from '@playwright/test'
import { openApp, setWeather, routeVia, shot, addLibraryClass } from './helpers.js'

// Turn-by-turn routes across the whole Demo matrix: every ordered pair of
// the seven offline places, in Hot and Clear, both phone sizes (the
// projects). The sheet opens, has real steps for any route over 5 m, and
// stays on screen even at 360x740. ILMU is never reached: pairs are bundled.

const NAMES = ['Auditorium 2', 'Library', 'Room 6307', 'Room 6304', 'Mind Link', 'Lecture Theatre 4108', 'Canteen']
const METRES = (text) => /(\d+)\s*m/.exec(text)?.[1] ?? null

const pairs = []
for (const from of NAMES) for (const to of NAMES) if (from !== to) pairs.push([from, to])

for (const [from, to] of pairs) {
  for (const weather of ['Hot', 'Clear']) {
    test(`turn-by-turn ${from} -> ${to} (${weather})`, async ({ page }) => {
      const errors = await openApp(page)
      await setWeather(page, weather)
      await routeVia(page, from, to)
      const compare = page.getByRole('region', { name: 'Compare routes' })
      await expect(compare).toBeVisible({ timeout: 30000 })
      await page.waitForTimeout(1200)
      const total = METRES((await compare.innerText())) ?? '0'
      const card = (await page.getByRole('button', { name: /Covered/ }).count()) ? /Covered/ : /Fastest/
      await page.getByRole('button', { name: card }).click({ force: true })

      const sheet = page.getByRole('region', { name: 'Route steps' })
      await expect(sheet).toBeVisible({ timeout: 15000 })
      // The sheet shows one step at a time: "Step 1 of N".
      const count = Number(/Step 1 of (\d+)/.exec(await sheet.innerText())?.[1] ?? 0)
      // A route over 5 m is never only Leave + Arrive.
      if (Number(total) > 5) expect(count).toBeGreaterThanOrEqual(3)
      expect(count).toBeGreaterThanOrEqual(2)
      // Long titles wrap, chips never push a sideways scrollbar.
      const sideways = await sheet.evaluate((el) => el.scrollWidth > el.clientWidth + 1)
      expect(sideways).toBe(false)
      // The sheet bottom is on screen.
      const { height } = page.viewportSize()
      const box = await sheet.boundingBox()
      expect(box.y + box.height).toBeLessThanOrEqual(height)

      if (from === 'Auditorium 2' && to === 'Library' && weather === 'Hot') {
        const titles = []
        for (let i = 1; i < count; i++) {
          titles.push(await sheet.locator('.step-title').innerText())
          await page.getByRole('button', { name: `Confirm step ${i} done` }).click()
        }
        expect(titles.join(' / ')).toContain('Cross the Level 3 bridge')
        await shot(page, 'turn-by-turn-bridge')
      }
      expect(errors).toEqual([])
    })
  }
}

// Bug: changing the weather while the route sheet is open kept the old
// route. With the compare sheet open, tapping weather to Hot must recompute
// the Hot route (covered 0 m / fastest ~46 m, Level 3 bridge) at once, and
// the next-up card's answer must match the new route.
test('weather change with the route sheet open recomputes the route', async ({ page }) => {
  const errors = await openApp(page)
  await addLibraryClass(page)
  // Clear: the next-class card routes to the Library, as in every weather.
  await setWeather(page, 'Clear')
  await page.getByRole('button', { name: /^Next up:/ }).click()
  const compare = page.getByRole('region', { name: 'Compare routes' })
  await expect(compare).toBeVisible({ timeout: 30000 })
  await expect(compare).toContainText('Library')
  await expect(compare).not.toContainText('Library entrance')
  await page.waitForTimeout(800)

  // Hot: the sheet recomputes at once. Covered is the Level 3 bridge (0 m);
  // Fastest stays the plain walk to the Level 1 entrance in every weather.
  await setWeather(page, 'Hot')
  await expect(page.getByRole('button', { name: /Covered/ })).toContainText('0 m open', { timeout: 10000 })
  await expect(page.getByRole('button', { name: /Fastest/ })).toContainText('5 m open')
  await page.getByRole('button', { name: /Covered/ }).first().click({ force: true })
  const sheet = page.getByRole('region', { name: 'Route steps' })
  await expect(sheet).toBeVisible()
  // The card matches the recomputed route: the covered way is 0 m in the sun.
  await expect(page.getByRole('status')).toContainText(/0 m in the sun/)
  expect(errors).toEqual([])
})

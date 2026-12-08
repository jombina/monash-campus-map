import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openApp, setWeather, routeVia, shot } from './helpers.js'

// Guard House -> B6 in Rain, on real /route answers saved from the live API:
// Covered steps into B3 by the Guard House, up the stairs and over the Level 3 bridge.
const saved = (from, to) => JSON.parse(readFileSync(new URL(`./fixtures/guard-b6/r_${from}_${to}.json`, import.meta.url)))

test('Guard House -> Room 6307 in Rain takes the B3 Level 3 bridge', async ({ page }) => {
  await openApp(page, { mode: 'user' })
  await page.route((u) => new URL(u).pathname === '/route', (r) => {
    const q = new URL(r.request().url()).searchParams
    return r.fulfill({ json: saved(q.get('from'), q.get('to')) })
  })
  await setWeather(page, 'Rain')
  await routeVia(page, 'Guard House', 'Room 6307')
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
  await page.getByRole('button', { name: /Covered/ }).click({ force: true })
  const sheet = page.getByRole('region', { name: 'Route steps' })
  await expect(sheet).toContainText('Step 1 of', { timeout: 15000 })
  await expect(page.getByText(/covered way, 0 m in the rain/)).toBeVisible()
  await shot(page, 'guard-b6-rain-step1')
  const count = Number((await sheet.textContent()).match(/Step 1 of (\d+)/)[1])
  const steps = []
  for (let i = 1; i < count; i++) {
    steps.push(await sheet.locator('.step-title').textContent())
    if (/bridge/i.test(steps.at(-1))) await shot(page, 'guard-b6-rain-bridge')
    await page.getByRole('button', { name: `Confirm step ${i} done` }).click()
  }
  const all = steps.join(' | ')
  expect(all).toMatch(/stairs up in B3 to Level 3/i)
  expect(all).toMatch(/Cross the Level 3 bridge into B5/)
})

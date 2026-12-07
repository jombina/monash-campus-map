import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { openApp, setWeather, routeVia, shot } from './helpers.js'

const PAIRS = [
  ['Auditorium 2', 'Library', 'aud2-library', 'demo'],
  ['Auditorium 2', '6307', 'aud2-6307', 'demo'],
  ['Health', 'Library', 'b3-b7', 'user'],
  ['Auditorium 1', '6304', 'aud1-6304', 'user'],
  ['Library', 'Active Learning', 'library-alc', 'user'],
  ['Library', 'Badminton', 'library-sports', 'user'],
]

for (const [from, to, name, mode] of PAIRS) {
  test(`route ${name}: compare, steps, rewind, undo, arrive`, async ({ page }) => {
    // User-mode pairs answer /route from a recorded backend reply.
    if (mode === 'user') {
      const { body } = JSON.parse(fs.readFileSync(`e2e/fixtures/routes/${name}.json`, 'utf8'))
      await page.route((u) => new URL(u).pathname === '/route', (r) => r.fulfill({ json: body }))
    }
    const errors = await openApp(page, { mode })
    await setWeather(page, 'Rain')
    await routeVia(page, from, to)
    const compare = page.getByRole('region', { name: 'Compare routes' })
    await expect(compare).toBeVisible({ timeout: 30000 })
    await page.waitForTimeout(2500)
    const text = await compare.innerText()
    expect(text).toMatch(/\d+ min · \d+ m open/)
    await shot(page, `route-${name}-compare`)
    const card = (await page.getByRole('button', { name: /Covered/ }).count()) ? /Covered/ : /Fastest/
    await page.getByRole('button', { name: card }).click({ force: true })
    const steps = page.getByRole('region', { name: 'Route steps' })
    await expect(steps).toContainText('Step 1 of')
    await page.waitForTimeout(1800)
    await shot(page, `route-${name}-steps`)
    await page.getByRole('button', { name: /Confirm step 1 done/ }).click({ force: true })
    await expect(steps).toContainText('Step 2 of')
    await page.getByRole('button', { name: 'Back to previous step' }).click({ force: true })
    await expect(steps).toContainText('Step 1 of')
    await page.getByRole('button', { name: /Confirm step 1 done/ }).click({ force: true })
    await page.getByRole('button', { name: 'Back to previous step' }).click({ force: true })
    await expect(steps).toContainText('Step 1 of')
    for (let i = 1; i < 40 && !(await steps.innerText()).includes("You're here"); i++) {
      await page.getByRole('button', { name: /Confirm step \d+ done/ }).click({ force: true })
      await page.waitForTimeout(300)
    }
    await expect(steps).toContainText("You're here")
    await page.waitForTimeout(800)
    await shot(page, `route-${name}-arrived`)
    expect(errors).toEqual([])
  })
}

test('Aud 2 -> Library: covered 0 m via the Level 3 bridge, fastest 5 m', async ({ page }) => {
  await openApp(page)
  await setWeather(page, 'Rain')
  await routeVia(page, 'Auditorium 2', 'Library')
  const compare = page.getByRole('region', { name: 'Compare routes' })
  await expect(compare).toContainText('Least open', { timeout: 30000 })
  await page.waitForTimeout(2000)
  await expect(page.getByRole('button', { name: /Covered/ })).toContainText('0 m open')
  await expect(page.getByRole('button', { name: /Fastest/ })).toContainText('5 m open')
  await page.getByRole('button', { name: /Covered/ }).click({ force: true })
  for (let i = 0; i < 8; i++) {
    if ((await page.getByRole('region', { name: 'Route steps' }).innerText()).includes('Level 3 bridge')) break
    await page.getByRole('button', { name: /Confirm step \d+ done/ }).click({ force: true })
  }
  await expect(page.getByRole('region', { name: 'Route steps' })).toContainText('Cross the Level 3 bridge')
  await page.waitForTimeout(1500)
  await shot(page, 'bridge-step')
})

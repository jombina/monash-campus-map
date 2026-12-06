import { test, expect } from '@playwright/test'
import { openApp, setWeather, shot, addSampleWeek, routeVia } from './helpers.js'

// With a route open, one tap on the weather chip updates the Compare card,
// the Library entrance, the next-class card and the map colours straight away.
test('weather change updates Compare card, next-class card and map at once', async ({ page }) => {
  await openApp(page)
  await addSampleWeek(page)
  await routeVia(page, 'Auditorium 2', 'Library')
  const compare = page.getByRole('region', { name: 'Compare routes' })
  const nextUp = page.locator('.next-up')
  const tint = page.locator('.weather-tint')
  await expect(compare).toBeVisible()
  await expect(page.getByRole('button', { name: /^Weather: Hot/ })).toBeVisible()
  await expect(compare).toContainText('Panas')
  await expect(compare).toContainText('Library')
  await expect(compare).not.toContainText('Library entrance')
  await expect(nextUp).not.toContainText('Library entrance')
  await expect(tint).toHaveClass(/tint-hot/)

  await setWeather(page, 'Clear')
  await expect(compare).toBeVisible()
  await expect(compare).toContainText('Two ways to go', { timeout: 3000 })
  await expect(compare).toContainText('Library entrance', { timeout: 3000 })
  await expect(nextUp).toBeVisible()
  await expect(tint).toHaveClass(/tint-clear/)

  await setWeather(page, 'Rain')
  await expect(compare).toContainText('Hujan', { timeout: 3000 })
  await expect(compare).not.toContainText('Library entrance', { timeout: 3000 })
  await expect(nextUp).not.toContainText('Library entrance', { timeout: 3000 })
  await expect(tint).toHaveClass(/tint-rain/)
})

test('User mode: Live brings back the live weather after a manual tap', async ({ page }) => {
  await openApp(page, { mode: 'user' })
  const chip = page.getByRole('button', { name: /^Weather:/ })
  const live = page.getByRole('button', { name: 'Back to live weather' })
  await expect(chip).toHaveAttribute('aria-label', /Weather: Hot/)
  await expect(page.getByText('Feels like 36')).toBeVisible()
  await expect(live).toBeHidden()
  await expect(chip).toContainText('Live · Hot')
  await shot(page, 'live-on')
  await chip.click()
  await expect(chip).toHaveAttribute('aria-label', /Weather: Clear/)
  await expect(live).toBeVisible()
  await expect(chip).not.toContainText('Live')
  await expect(page.getByText('Feels like 36')).toBeHidden()
  const box = await live.boundingBox()
  const { width } = page.viewportSize()
  expect(box.x + box.width).toBeLessThanOrEqual(width)
  await shot(page, 'live-chip')
  await live.click()
  await expect(chip).toHaveAttribute('aria-label', /Weather: Hot/)
  await expect(live).toBeHidden()
  await expect(chip).toContainText('Live · Hot')
  await expect(page.getByText('Feels like 36')).toBeVisible()
})

test('Judge mode: no live label, manual only', async ({ page }) => {
  await openApp(page)
  await expect(page.getByRole('button', { name: /^Weather:/ })).not.toContainText('Live')
  await expect(page.getByRole('button', { name: 'Back to live weather' })).toBeHidden()
})

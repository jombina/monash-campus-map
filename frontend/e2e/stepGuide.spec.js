import { test, expect } from '@playwright/test'
import { openApp, setWeather, routeVia } from './helpers.js'

test('steps sheet: summary line and read-aloud toggle', async ({ page }, info) => {
  await page.addInitScript(() => {
    window.__spoken = []
    window.__cancels = 0
    const synth = window.speechSynthesis
    synth.speak = (u) => window.__spoken.push(u.text)
    synth.cancel = () => { window.__cancels += 1 }
  })
  await openApp(page)
  await setWeather(page, 'Hot')
  await routeVia(page, 'Auditorium 2', 'Room 6307')
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: /Covered|Fastest/ }).first().click({ force: true })

  const sheet = page.getByRole('region', { name: 'Route steps' })
  await expect(sheet).toBeVisible({ timeout: 15000 })
  await expect(sheet.getByText(/^\d+ min · \d+ m( · \d+ floor changes?)?$/)).toBeVisible()

  // Step audio is latched: once on, each step is read as it becomes current.
  const title = () => sheet.getByRole('listitem').first().locator('.step-title').innerText()
  const spoken = () => page.evaluate(() => window.__spoken)
  await sheet.getByRole('button', { name: /^Turn step audio on/ }).click()
  const first = await title()
  await expect.poll(spoken).toEqual([first])
  await page.getByRole('button', { name: 'Confirm step 1 done' }).click({ force: true })
  await expect(sheet).toContainText('Step 2 of')
  const second = await title()
  await expect.poll(spoken).toEqual([first, second])
  await sheet.getByRole('button', { name: 'Turn step audio off' }).click()
  await page.getByRole('button', { name: 'Confirm step 2 done' }).click({ force: true })
  await page.waitForTimeout(500)
  expect(await spoken()).toEqual([first, second])

  const { height } = page.viewportSize()
  const box = await sheet.boundingBox()
  expect(box.y + box.height).toBeLessThanOrEqual(height)
  await page.screenshot({ path: `../test-results/step-guide-${info.project.name}.png` })
})

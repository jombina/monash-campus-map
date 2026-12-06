import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { openApp, dismissTips } from './helpers.js'

// The full Demo mode flow a judge sees, done by actions only, saved as
// numbered screenshots plus a video in e2e/screenshots/judge-flow/.
const DIR = 'e2e/screenshots/judge-flow'

test.use({ video: { mode: 'on', size: { width: 390, height: 844 } } })

test('Judge flow: land, tour by doing, walk to arrival', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone-390', 'recorded once at 390x844')
  fs.mkdirSync(DIR, { recursive: true })
  let n = 0
  const snap = (name) => page.screenshot({ path: `${DIR}/${String(++n).padStart(2, '0')}-${name}.png` })

  await page.route((u) => new URL(u).pathname === '/route', (r) => r.abort())
  await openApp(page, { tour: true })
  await dismissTips(page)
  await page.waitForTimeout(300)
  await snap('land-hot')
  const card = page.getByRole('dialog', { name: 'Tip' })
  await expect(card).toBeVisible()
  await page.waitForTimeout(1500)
  await snap('tour-1-compare')

  await page.getByRole('button', { name: /Covered/ }).click()
  await page.waitForTimeout(400)
  await snap('tour-1-done')
  await expect(card).toContainText('Clear = fastest way')
  await page.waitForTimeout(1500)
  await snap('tour-2-weather')

  const weather = page.getByRole('button', { name: /^Weather:/ })
  await weather.click()
  await page.waitForTimeout(700)
  await snap('weather-clear-reroute')
  await expect(card).toContainText('Open your classes', { timeout: 6000 })
  await page.waitForTimeout(1200)
  await snap('tour-3-classes')

  await page.locator('header button[aria-expanded]').click()
  await page.waitForTimeout(800)
  await snap('classes-list')
  await page.getByRole('list', { name: 'Upcoming' }).getByRole('listitem').filter({ hasText: 'FIT1045' }).first().click({ force: true })
  await expect(card).toContainText('Ask in Manglish', { timeout: 8000 })
  await page.waitForTimeout(1500)
  await snap('tour-4-ask')

  await page.getByRole('button', { name: 'Ask voice assistant' }).click()
  await expect(card).toBeHidden({ timeout: 6000 })
  await page.waitForTimeout(800)
  await snap('ask-open')
  await page.getByRole('button', { name: /Close/ }).first().click({ force: true })

  // Back to the hot moment and walk the covered way to the Library.
  for (let i = 0; i < 4 && !(await weather.getAttribute('aria-label')).includes('Hot'); i++) await weather.click()
  await page.getByRole('button', { name: /^Next up:/ }).click()
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible()
  await page.waitForTimeout(1800)
  await snap('compare-hot')
  await page.getByRole('button', { name: /Covered/ }).click()
  const steps = page.getByRole('region', { name: 'Route steps' })
  for (let i = 1; i < 10 && !(await steps.innerText()).includes("You're here"); i++) {
    await page.waitForTimeout(1200)
    await snap(`step-${i}`)
    await page.getByRole('button', { name: /Mark step \d+ done/ }).click({ force: true })
  }
  await page.waitForTimeout(1200)
  await snap('arrived')
  const video = page.video()
  await page.close()
  await video.saveAs(`${DIR}/judge-flow.webm`)
})

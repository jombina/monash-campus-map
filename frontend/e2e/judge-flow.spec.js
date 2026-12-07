import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { openApp, dismissTips } from './helpers.js'

// The full Judge mode flow a judge sees on a first visit, done by actions
// only, saved as numbered screenshots plus a video in e2e/screenshots/judge-flow/.
const DIR = 'e2e/screenshots/judge-flow'

test.use({ video: { mode: 'on', size: { width: 390, height: 844 } } })

test('Judge flow: land, add the sample week, walk the covered way to the Library', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone-390', 'recorded once at 390x844')
  fs.mkdirSync(DIR, { recursive: true })
  let n = 0
  const snap = (name) => page.screenshot({ path: `${DIR}/${String(++n).padStart(2, '0')}-${name}.png` })

  await page.route((u) => new URL(u).pathname === '/route', (r) => r.abort())
  await page.route((u) => new URL(u).pathname === '/timetable', (r) => r.abort())
  await openApp(page, { tour: true })
  await snap('land')
  await dismissTips(page)
  // No old tour: the clean map stays clean.
  await expect(page.getByRole('dialog', { name: 'Tip' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Compare routes' })).toHaveCount(0)
  await snap('clean-map')

  await page.getByRole('button', { name: 'Snap timetable or location' }).click()
  await page.getByRole('button', { name: 'Timetable', exact: true }).click()
  await page.getByRole('button', { name: /^Sample:/ }).click()
  await snap('sample-preview')
  await page.getByRole('button', { name: 'Use this photo' }).click()
  const list = page.getByRole('list', { name: 'Upcoming' })
  await expect(list.getByRole('listitem').filter({ hasText: /FIT10|MAT18/ })).toHaveCount(5)
  await snap('classes-list')
  await list.getByRole('listitem').filter({ hasText: 'Study slot' }).click({ force: true })
  const compare = page.getByRole('region', { name: 'Compare routes' })
  await expect(compare).toBeVisible()
  await expect(compare.getByRole('button', { name: /Fastest/ })).toContainText('5 m open')
  await page.waitForTimeout(1800)
  await snap('compare-hot')

  await page.getByRole('button', { name: /Covered/ }).click()
  const steps = page.getByRole('region', { name: 'Route steps' })
  for (let i = 1; i < 10 && !(await steps.innerText()).includes("You're here"); i++) {
    await page.waitForTimeout(1200)
    await snap(`step-${i}`)
    await page.getByRole('button', { name: /Confirm step \d+ done/ }).click({ force: true })
  }
  await page.waitForTimeout(1200)
  await snap('arrived')
  const video = page.video()
  await page.close()
  await video.saveAs(`${DIR}/judge-flow.webm`)
})

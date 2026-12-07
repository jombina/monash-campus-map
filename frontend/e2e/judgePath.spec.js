import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { openApp } from './helpers.js'

// The judge's path in Judge mode (?mode=demo): every sample and the Ask
// tap-to-try question, with the server down. Each answer must come from the
// app's prepared answers and bundled routes: no ILMU, no live route.
const DIR = 'e2e/screenshots/judge-path'
const SERVER = ['/timetable', '/snap', '/event', '/ask', '/api/asr', '/route']

// Next occurrence of each sample class, to know which one is next right now.
const WEEK = [['FIT1045', 1, 14, 16], ['FIT1045', 1, 16, 18], ['FIT1047', 2, 8, 10], ['FIT1050', 3, 10, 12], ['MAT1830', 4, 13, 15]]
// Same rule as the app: a class stays on today until it has ended.
function nextClassNow(now = new Date()) {
  const at = ([, wd, from, to]) => {
    const d = new Date(now)
    const ahead = (wd - d.getDay() + 7) % 7
    const endedToday = ahead === 0 && d.getHours() >= to
    d.setDate(d.getDate() + (endedToday ? 7 : ahead))
    d.setHours(from, 0, 0, 0)
    return d.getTime()
  }
  return WEEK.toSorted((a, b) => at(a) - at(b))[0][0]
}

async function inView(page, locator) {
  const b = await locator.boundingBox()
  const { width, height } = page.viewportSize()
  expect(b.x).toBeGreaterThanOrEqual(0)
  expect(b.y).toBeGreaterThanOrEqual(0)
  expect(b.x + b.width).toBeLessThanOrEqual(width + 1)
  expect(b.y + b.height).toBeLessThanOrEqual(height + 1)
}

async function useSample(page, option) {
  await page.getByRole('button', { name: 'Snap timetable or location' }).click()
  await page.getByRole('button', { name: option, exact: true }).click()
  const thumb = page.getByRole('button', { name: /^Sample:/ })
  await inView(page, thumb)
  await thumb.click()
  const use = page.getByRole('button', { name: 'Use this photo' })
  await expect(page.locator('img[src^="/samples/"]').last()).toBeVisible()
  await inView(page, use)
  return use
}

test('Judge mode: every sample and Ask answer instantly, offline', async ({ page }, info) => {
  const tag = info.project.name.replace('phone-', '')
  fs.mkdirSync(DIR, { recursive: true })
  const shot = (name) => page.screenshot({ path: `${DIR}/${tag}-${name}.png` })
  const reached = []
  for (const path of SERVER) {
    await page.route((u) => new URL(u).pathname === path, (r) => {
      reached.push(path)
      return r.abort()
    })
  }
  const errors = await openApp(page)

  // 1. Clean landing: campus map, no route, no sheet, no next-up card.
  await expect(page.getByRole('region', { name: 'Compare routes' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Next up:/ })).toHaveCount(0)
  await shot('1-landing')

  // 2. Timetable sample -> the five classes, the next one on top.
  await (await useSample(page, 'Timetable')).click()
  const list = page.getByRole('list', { name: 'Upcoming' })
  await expect(list.getByRole('listitem').filter({ hasText: /FIT10|MAT18/ })).toHaveCount(5)
  for (const unit of ['FIT1045', 'FIT1047', 'FIT1050', 'MAT1830']) await expect(list).toContainText(unit)
  await expect(list.getByRole('listitem').filter({ hasText: 'Next' })).toContainText(nextClassNow())
  await shot('2-timetable')
  await expect(list).toBeHidden({ timeout: 5000 })
  const nextUp = page.getByRole('button', { name: /^Next up:/ })
  await expect(nextUp).toContainText(nextClassNow())
  await inView(page, nextUp)

  // 3. Where I am sample -> outside Auditorium 2.
  await (await useSample(page, 'Where I am')).click()
  await expect(page.getByText(/Outside Auditorium 2/)).toBeVisible()
  await shot('3-where-i-am')

  // 4. Poster sample -> NVIDIA workshop, walked to ALC 6103 (Level 1), not 6304.
  await (await useSample(page, 'Event poster')).click()
  const compare = page.getByRole('region', { name: 'Compare routes' })
  await expect(compare).toBeVisible()
  await expect(compare).not.toContainText('6304')
  const label = page.getByTestId('event-label').filter({ hasText: 'ALC 6103' })
  await expect(label).toContainText('9 Oct · 10:30-14:30 · ALC 6103')
  await expect(label).toContainText('NVIDIA Workshop')
  await expect(label).toContainText('Past')
  await inView(page, label)
  await expect(page.getByTestId('event-label').filter({ hasText: '8 Oct · 12:00-16:00 · Auditorium 2' })).toHaveCount(1)
  await page.waitForTimeout(1500) // the metres count up
  await shot('4-poster-route')
  // The fastest walk here is already fully covered, so it is the only card.
  await expect(compare).toContainText('This walk is already the most covered')
  await expect(compare.getByRole('button', { name: /Covered/ })).toHaveCount(0)
  await compare.getByRole('button', { name: /Fastest/ }).click()
  await expect(page.getByText(/6103/).first()).toBeVisible()
  await shot('4b-poster-steps')
  await page.locator('header button[aria-expanded]').click()
  const past = list.getByRole('listitem').filter({ hasText: 'NVIDIA Workshop' })
  await expect(past).toHaveCount(2)
  await expect(past.filter({ hasText: 'ALC 6103' })).toContainText('Past')
  await expect(past.filter({ hasText: 'ALC 6103' })).toContainText('9 Oct')
  await shot('5-poster-past')
  await page.locator('header button[aria-expanded]').click()

  // 5. Ask tap-to-try -> Auditorium 2 to Room 6307, all indoors.
  await page.getByRole('button', { name: 'Ask voice assistant' }).click()
  const prompt = page.getByRole('button', { name: 'Hujan, how to go 6307 tak basah?' })
  await inView(page, prompt)
  await shot('6-ask-prompts')
  await prompt.click()
  await expect(compare).toBeVisible()
  await expect(compare).toContainText('6307')
  await expect(compare).toContainText('0 m')
  await page.waitForTimeout(1500) // the metres count up
  await shot('7-ask-6307')

  // 6. The pitch video's other walk: Library, 5 m in the sun vs 0 m covered.
  await page.getByRole('button', { name: 'Ask voice assistant' }).click()
  await page.getByRole('button', { name: 'Hujan, how to go Library tak basah?' }).click()
  await expect(compare.getByRole('button', { name: /Fastest/ })).toContainText('5 m open')
  await expect(compare.getByRole('button', { name: /Covered/ })).toContainText('0 m open')
  await page.waitForTimeout(1500) // the metres count up
  await shot('8-ask-library')

  // Routes are bundled and the question is read on the phone.
  expect(reached.filter((p) => ['/route', '/ask', '/api/asr'].includes(p))).toEqual([])
  expect(errors.filter((e) => !/Failed to load resource|ERR_FAILED/.test(e))).toEqual([])
})

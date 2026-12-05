import { test, expect } from '@playwright/test'
import { openApp, overlaps, pinsInView, shot } from './helpers.js'
import ROUTE from '../src/data/sampleRoute.json' with { type: 'json' }

const OWN = {
  items: [{ unitCode: 'FIT9999', room: '6307', day: 'Monday', startTime: '09:00', endTime: '11:00', building: 'Building 6A', level: 3, lat: 3.063802, lng: 101.600332, resolved: true }],
  trace: [],
  needsClarification: false,
}

const mockTimetable = (page, json) => page.route((u) => new URL(u).pathname === '/timetable', (r) => r.fulfill({ json }))

async function paste(page, text) {
  await page.getByRole('button', { name: 'Timetable', exact: true }).click()
  await page.getByRole('button', { name: 'Paste' }).click()
  await page.getByLabel('Timetable text').fill(text)
  await page.getByRole('button', { name: 'Read timetable' }).click()
}

test('User mode: own timetable survives a reload, no sample items', async ({ page }) => {
  await mockTimetable(page, OWN)
  await openApp(page, { mode: 'user' })
  await paste(page, 'FIT9999 Lecture 6307 Monday 09:00-11:00')
  await expect(page.getByText('1 class added')).toBeVisible()
  await page.reload()
  await page.waitForTimeout(2500)
  await expect(page.getByRole('region', { name: "What's in the photo?" })).toBeHidden()
  await page.getByRole('button', { name: /^Classes, 1 items/ }).click()
  const list = page.getByRole('list', { name: 'Upcoming' })
  await expect(list).toContainText('FIT9999')
  await expect(list).not.toContainText('AI Study Jam')
})

test('User mode: a failed read says why and adds nothing', async ({ page }) => {
  await mockTimetable(page, { ok: false, message: 'ILMU is unreachable right now.' })
  await openApp(page, { mode: 'user' })
  await paste(page, 'something unreadable')
  await expect(page.getByText('ILMU is unreachable right now.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Add your timetable' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Classes/ })).toHaveCount(0)
})

test('A failed route says so', async ({ page }) => {
  await page.route((u) => new URL(u).pathname === '/route', (r) => r.fulfill({ status: 502, json: {} }))
  await mockTimetable(page, OWN)
  await openApp(page, { mode: 'user' })
  await paste(page, 'FIT9999')
  await page.waitForTimeout(2500)
  await page.getByRole('button', { name: /^Next up:/ }).click()
  await expect(page.getByText("Couldn't draw that walk. Try again.")).toBeVisible()
})

test('User mode: three hints appear, stay clear and are logged', async ({ page }) => {
  const usage = []
  await page.route((u) => new URL(u).pathname === '/route', (r) => r.fulfill({ json: ROUTE }))
  await mockTimetable(page, OWN)
  const errors = await openApp(page, { mode: 'user', usage, tour: true })
  const tip = page.getByRole('dialog', { name: 'Tip' })
  const nextUp = page.locator('.next-up')
  const clearOfNextUp = async () => {
    await page.waitForTimeout(900)
    if (await nextUp.count()) expect(overlaps(await tip.boundingBox(), await nextUp.boundingBox())).toBe(false)
  }
  const tourEvents = () => usage.filter((e) => e.event.startsWith('tour_')).map((e) => [e.event, e.props.step])

  await expect(tip).toContainText('Add your timetable')
  await clearOfNextUp()
  await shot(page, 'user-tour-1')
  await paste(page, 'FIT9999')

  await expect(tip).toContainText('next class')
  await clearOfNextUp()
  await shot(page, 'user-tour-2')
  await page.getByRole('button', { name: /^Next up:/ }).click()

  await expect(tip).toContainText('Pick a route')
  await clearOfNextUp()
  await pinsInView(page, tip)
  await shot(page, 'user-tour-3')
  await expect.poll(tourEvents).toEqual([['tour_step', 1], ['tour_step', 2], ['tour_step', 3]])

  // "?" then Replay starts from the first hint; Skip logs the step and it stays closed.
  await page.getByRole('button', { name: 'Show tips' }).click()
  await page.getByRole('button', { name: 'Replay the tour' }).click()
  await expect(tip).toContainText('Add your timetable')
  await clearOfNextUp()
  await tip.getByRole('button', { name: 'Skip' }).click()
  await expect(tip).toBeHidden()
  await expect.poll(() => tourEvents().at(-1)).toEqual(['tour_skipped', 1])
  await page.reload()
  await page.waitForTimeout(3000)
  await expect(tip).toBeHidden()
  expect(errors).toEqual([])
})

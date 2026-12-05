import { test, expect } from '@playwright/test'
import { openApp } from './helpers.js'

const OWN = {
  items: [{ unitCode: 'FIT9999', room: '6307', day: 'Monday', startTime: '09:00', endTime: '11:00', building: 'Building 6A', level: 3, lat: 3.063802, lng: 101.600332, resolved: true }],
  trace: [],
  needsClarification: false,
}

const mockTimetable = (page, json) => page.route((u) => new URL(u).pathname === '/timetable', (r) => r.fulfill({ json }))

async function paste(page, text) {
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
  await expect(page.getByRole('region', { name: 'Add your timetable' })).toBeHidden()
  await page.getByRole('button', { name: /^Classes, 1 items/ }).click()
  const list = page.getByRole('list', { name: 'Upcoming' })
  await expect(list).toContainText('FIT9999')
  await expect(list).not.toContainText('AI Study Jam')
})

test('User mode: the prepared week is never added as your own', async ({ page }) => {
  await mockTimetable(page, { ...OWN, fallback: true })
  await openApp(page, { mode: 'user' })
  await paste(page, 'something unreadable')
  await expect(page.getByText(/Couldn't read that/)).toBeVisible()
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

import { test, expect } from '@playwright/test'
import { openApp, shot } from './helpers.js'

// Allocate+ week: Workshop matched to a room, Applied of the same unit with
// an unmatched room, and two rows with no day/time.
const SCAN = {
  items: [
    { unitCode: 'FIT1058', type: 'Workshop', room: '6307', day: 'Monday', startTime: '09:00', endTime: '11:00', building: 'Building 6A', level: 3, lat: 3.063802, lng: 101.600332, resolved: true },
    { unitCode: 'FIT1058', type: 'Applied', room: 'MA_Audi_2_6117', day: 'Wednesday', startTime: '13:00', endTime: '15:00', resolved: false, needsPlace: true },
  ],
  unread: [
    { unitCode: 'FIT1047', type: 'Applied', room: '6304', day: '', startTime: '', text: 'FIT1047 Applied 6304' },
    { unitCode: '', text: 'MAT1830 ?? Thu' },
  ],
  trace: [],
  needsClarification: false,
}

async function scan(page) {
  await page.route((u) => new URL(u).pathname === '/timetable', (r) => r.fulfill({ json: SCAN }))
  await openApp(page, { mode: 'user' })
  await page.getByRole('button', { name: 'Timetable', exact: true }).click()
  await page.getByRole('button', { name: 'Paste' }).click()
  await page.getByLabel('Timetable text').fill('FIT1058 week')
  await page.getByRole('button', { name: 'Read timetable' }).click()
}

const sheetFits = async (page) => {
  const vh = page.viewportSize().height
  for (const s of await page.locator('.sheet-panel').all()) {
    const b = await s.boundingBox()
    expect(b.height).toBeLessThanOrEqual(vh * 0.63)
    expect(b.y).toBeGreaterThanOrEqual(0)
  }
}

test('Both FIT1058 classes show with their type; a missing place is flagged', async ({ page }) => {
  await scan(page)
  const list = page.getByRole('list', { name: 'Upcoming' })
  await expect(list).toContainText('FIT1058 · Workshop')
  await expect(list).toContainText('FIT1058 · Applied')
  await expect(list).toContainText('Set place')
  await expect(page.getByTestId('need-place-chip')).toHaveText(/1 needs a place/)
  await expect(page.getByTestId('unread-notice')).toContainText("2 classes couldn't be read")
  await shot(page, 'classes-unread-notice')
})

test('Edit a class place, it survives a reload', async ({ page }) => {
  await scan(page)
  await page.getByRole('button', { name: 'Edit FIT1058 · Workshop' }).click()
  await expect(page.getByRole('button', { name: /Change place/ })).toBeVisible()
  await sheetFits(page)
  await shot(page, 'classes-editor')
  await page.getByRole('button', { name: /Change place/ }).click()
  await page.getByLabel('Your location').fill('Library')
  await page.getByRole('region', { name: 'Where is this class' }).getByRole('button', { name: /^Library/ }).first().click()
  await page.getByLabel('Start time').fill('10:00')
  await page.getByRole('button', { name: 'Save' }).click()
  await page.reload()
  await page.waitForTimeout(2500)
  await page.getByRole('button', { name: /^Classes/ }).click()
  const list = page.getByRole('list', { name: 'Upcoming' })
  await expect(list.getByRole('listitem').filter({ hasText: 'FIT1058 · Workshop' })).toContainText('10:00')
  await expect(list.getByRole('listitem').filter({ hasText: 'FIT1058 · Workshop' })).toContainText('B7')
})

test('needsPlace: tap opens the editor, set place, marker clears', async ({ page }) => {
  await scan(page)
  await page.getByRole('listitem').filter({ hasText: 'FIT1058 · Applied' }).click()
  await page.getByRole('button', { name: 'Set place' }).click()
  await page.getByLabel('Your location').fill('Library')
  await page.getByRole('region', { name: 'Where is this class' }).getByRole('button', { name: /^Library/ }).first().click()
  await page.getByRole('button', { name: 'Save' }).click()
  const row = page.getByRole('listitem').filter({ hasText: 'FIT1058 · Applied' })
  await expect(row).not.toContainText('Set place')
})

test('Unread: Add opens the editor with the read text, delete removes a class', async ({ page }) => {
  await scan(page)
  await page.getByTestId('unread-notice').getByRole('button', { name: 'Add' }).click()
  await expect(page.getByText('Read: “FIT1047 Applied 6304”')).toBeVisible()
  await expect(page.getByLabel('Unit code')).toHaveValue('FIT1047')
  await sheetFits(page)
  await shot(page, 'classes-add-unread')
  await page.getByLabel('Day', { exact: true }).selectOption('Friday')
  await page.getByLabel('Start time').fill('14:00')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByTestId('unread-notice')).toContainText("1 class couldn't be read")
  await expect(page.getByRole('list', { name: 'Upcoming' })).toContainText('FIT1047 · Applied')
  await page.getByRole('button', { name: 'Edit FIT1058 · Workshop' }).click()
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByRole('list', { name: 'Upcoming' })).not.toContainText('FIT1058 · Workshop')
})

test('Rename a class: new code and type show on the list, empty code blocks Save', async ({ page }) => {
  await scan(page)
  await page.getByRole('button', { name: 'Edit FIT1058 · Workshop' }).click()
  await page.getByLabel('Unit code').fill('')
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled()
  await page.getByLabel('Unit code').fill('FIT1045')
  await page.getByLabel('Class type').fill('Lecture')
  await page.getByRole('button', { name: 'Save' }).click()
  const list = page.getByRole('list', { name: 'Upcoming' })
  await expect(list).toContainText('FIT1045 · Lecture')
  await expect(list).not.toContainText('FIT1058 · Workshop')
})

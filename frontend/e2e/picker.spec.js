import { test, expect } from '@playwright/test'
import { openApp, shot } from './helpers.js'

const NONE = 'No mapped place matches that, try a room code like 6307.'

test('Where to: tapping From or To puts the cursor in that row', async ({ page }) => {
  await openApp(page, { mode: 'user' })
  await page.getByRole('button', { name: /Search campus/ }).click()
  await expect(page.getByRole('button', { name: /^Library B7/ })).toContainText('B7 · all levels')
  await page.getByRole('button', { name: /^From:/ }).click()
  const box = page.getByLabel('Filter places')
  await expect(box).toBeFocused()
  await expect(box).toHaveCount(1)
  await page.keyboard.type('aud 2')
  await shot(page, 'picker-typing-from')
  await page.locator('div.overflow-y-auto > button').first().click({ force: true })
  await expect(page.getByRole('button', { name: 'From: Auditorium 2' })).toBeVisible()
  await expect(box).toBeFocused()
  await page.keyboard.type('zzzz')
  await expect(page.getByText(NONE)).toBeVisible()
})

test.describe('GPS denied', () => {
test.use({ permissions: [] })
test('Where are you now: no match says so and offers quick picks', async ({ page }) => {
  await openApp(page, { mode: 'user' })
  await page.getByRole('button', { name: 'Close' }).first().click()
  await page.getByRole('button', { name: /Where am I/ }).click()
  const sheet = page.getByRole('region', { name: 'Where are you now' })
  await sheet.getByLabel('Your location').fill('zzzz')
  await expect(sheet.getByText(NONE)).toBeVisible()
  for (const name of [/Auditorium 2/, /^Library$/, /Canteen/, /6307/]) await expect(sheet.getByRole('button', { name })).toBeVisible()
  await shot(page, 'picker-no-match')
})
})

test('An explicit Level 1 entrance stays Level 1 in Hot weather', async ({ page }) => {
  await openApp(page, { mode: 'user' })
  const walk = { segments: [{ coords: [[101.600582, 3.064201], [101.599959, 3.064172]], level: 1, covered: true }], distanceM: 70, walkMin: 1, openM: 0, coveredM: 70, steps: [] }
  const asked = []
  await page.route((u) => new URL(u).pathname === '/route', (r) => {
    asked.push(new URL(r.request().url()).search)
    return r.fulfill({ json: { fastest: walk, covered: null } })
  })
  await page.getByRole('button', { name: /Search campus/ }).click()
  await page.getByRole('button', { name: /^From:/ }).click()
  await page.getByRole('button', { name: /^Library Entrance, Level 1/ }).click()
  await expect(page.getByRole('button', { name: 'From: Library Entrance, Level 1' })).toBeVisible()
  await shot(page, 'picker-library-l1')
  await page.keyboard.type('Aud 2')
  await page.locator('div.overflow-y-auto > button').first().click({ force: true })
  await page.getByRole('button', { name: /Find route/ }).click()
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
  expect(asked.join()).toContain('1000774553')
})

test('User mode searches the whole campus; Demo mode keeps its own list', async ({ page }) => {
  await openApp(page, { mode: 'user' })
  await page.getByRole('button', { name: /Search campus/ }).click()
  await page.getByRole('button', { name: /^From:/ }).click()
  const rows = page.locator('div.overflow-y-auto > button')
  for (const [q, name] of [['toilet', /Toilet/], ['auditorium 1', /^Auditorium 1/], ['maybank', /Maybank/], ['6308', /^Room 6308/]]) {
    await page.getByLabel('Filter places').fill(q)
    await expect(rows.first()).toContainText(name)
  }
  await shot(page, 'picker-room-6308')
  await rows.first().click()
  await page.keyboard.type('aud 2')
  await rows.first().click()
  await expect(page.getByRole('button', { name: /Find route/ })).toBeEnabled()
})

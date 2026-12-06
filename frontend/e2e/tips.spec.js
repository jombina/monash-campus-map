import { test, expect } from '@playwright/test'
import { openApp, shot } from './helpers.js'

const card = (page) => page.getByRole('region', { name: 'What you can do' })
const help = (page) => page.getByRole('button', { name: 'Show tips' })
const row = (page, name) => card(page).getByRole('button', { name: new RegExp(`^${name}`) })
const ROWS = ['Snap your timetable', 'Snap where you are', 'Snap an event poster', 'Ask in rojak', 'Change the weather']

for (const mode of ['demo', 'user']) {
  test(`? lists what the app does (${mode})`, async ({ page }) => {
    const errors = await openApp(page, { mode })
    await help(page).click()
    for (const name of ROWS) await expect(row(page, name)).toBeVisible()
    await page.waitForTimeout(900)
    const box = await card(page).boundingBox()
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize().height)
    expect(await card(page).evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
    await shot(page, `tips-${mode}`)

    await row(page, 'Ask in rojak').click()
    await expect(card(page)).toBeHidden()
    await expect(page.getByRole('region', { name: /ask/i })).toBeVisible()
    expect(errors).toEqual([])
  })
}

test('snap rows open their step, other openers start at the chooser', async ({ page }) => {
  await openApp(page)
  await help(page).click()
  await row(page, 'Snap your timetable').click()
  await expect(page.getByRole('region', { name: 'Add your timetable' })).toBeVisible()
  await help(page).click()
  await row(page, 'Snap an event poster').click()
  await expect(page.getByRole('region', { name: 'Add event poster' })).toBeVisible()
  await help(page).click()
  await page.getByRole('button', { name: 'Snap timetable or location' }).click()
  await expect(page.getByRole('region', { name: "What's in the photo?" })).toBeVisible()
})

test('where you are opens the photo step, weather changes once, ? closes the card', async ({ page }) => {
  await openApp(page)
  const weather = page.getByRole('button', { name: /^Weather:/ })
  const before = await weather.getAttribute('aria-label')
  await help(page).click()
  await row(page, 'Snap where you are').click()
  await expect(card(page)).toBeHidden()
  await expect(page.getByRole('button', { name: 'Photo' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Upload' })).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).first().click()
  await help(page).click()
  await row(page, 'Change the weather').click()
  await expect(card(page)).toBeHidden()
  await expect(weather).not.toHaveAttribute('aria-label', before)
  await help(page).click()
  await expect(card(page)).toBeVisible()
  await help(page).click()
  await expect(card(page)).toBeHidden()
})

test('Replay the tour starts the tour', async ({ page }) => {
  await openApp(page)
  await help(page).click()
  await card(page).getByRole('button', { name: 'Replay the tour' }).click()
  await expect(card(page)).toBeHidden()
  await expect(page.getByRole('dialog', { name: 'Tip' })).toBeVisible()
})

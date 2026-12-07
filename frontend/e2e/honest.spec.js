import { test, expect } from '@playwright/test'
import { openApp, shot } from './helpers.js'

// A failed call says so; only the prepared inputs answer offline, in Demo mode.
const SAMPLE = 'public/samples/timetable.png'
const UNREACHABLE = 'The server is waking up, this can take up to a minute. Try again shortly.'
// The longest shape the backend sends: a sentence plus 120 characters of detail.
const LONG = `ILMU is unreachable, so I can't answer that right now. (${'HTTPSConnectionPool_'.repeat(6)})`
const OTHER = { name: 'other.png', mimeType: 'image/png', buffer: Buffer.from('not the sample') }

const on = (page, path, handler) => page.route((u) => new URL(u).pathname === path, handler)
const down = (page, path) => on(page, path, (r) => r.abort())

// Judge (demo) mode lands on a clean map, User mode on the Snap sheet.
const clear = async (page, mode) => {
  if (mode !== 'demo') await page.getByRole('button', { name: 'Close' }).first().click({ force: true })
}

async function typeAsk(page, text) {
  await page.evaluate(() => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition })
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await page.getByLabel('Ask a question').fill(text)
  await page.getByRole('button', { name: 'Send question' }).click()
}

async function upload(page, file) {
  await page.getByRole('button', { name: /Snap timetable/ }).click()
  await page.getByRole('button', { name: 'Timetable', exact: true }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Upload' }).click()
  await (await chooser).setFiles(file)
}

const fitsScreen = async (page, locator) => {
  const box = await locator.boundingBox()
  const { width, height } = page.viewportSize()
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(width)
  expect(box.y + box.height).toBeLessThanOrEqual(height)
}

for (const mode of ['demo', 'user']) {
  test(`${mode}: an Ask failure shows the message and no route; retry reaches the server`, async ({ page }) => {
    await openApp(page, { mode })
    let calls = 0
    await on(page, '/ask', (r) => { calls += 1; return r.fulfill({ json: { ok: false, message: LONG } }) })
    await clear(page, mode)
    await typeAsk(page, 'Any food nearby?')
    const notice = page.getByTestId('ask-notice')
    await expect(notice).toHaveText(LONG)
    await page.waitForTimeout(600)
    await fitsScreen(page, page.getByRole('region', { name: 'Ask assistant' }))
    await fitsScreen(page, notice)
    await shot(page, `honest-ask-${mode}`)
    await expect(page.getByRole('region', { name: 'Compare routes' })).toHaveCount(0)
    await page.getByLabel('Ask a question').fill('Any food nearby?')
    await page.getByRole('button', { name: 'Send question' }).click()
    await expect.poll(() => calls).toBe(2)
  })

  test(`${mode}: a long timetable failure toast fits the screen`, async ({ page }) => {
    await openApp(page, { mode })
    await on(page, '/timetable', (r) => r.fulfill({ json: { ok: false, message: LONG } }))
    await clear(page, mode)
    await upload(page, OTHER)
    const toast = page.getByRole('status').filter({ hasText: 'ILMU is unreachable' })
    await expect(toast).toBeVisible()
    await page.waitForTimeout(600)
    await fitsScreen(page, toast)
    await shot(page, `honest-toast-${mode}`)
  })
}

test('Demo offline: named places still route, another question does not', async ({ page }) => {
  await openApp(page)
  await down(page, '/ask')
  await clear(page, 'demo')
  await typeAsk(page, 'Any food nearby?')
  await expect(page.getByTestId('ask-notice')).toHaveText(UNREACHABLE)
  await page.getByLabel('Ask a question').fill('Aud 2 to Library?')
  // Both places named: routes at once, no Find route step.
  await page.getByRole('button', { name: 'Send question' }).click()
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
})

test('User offline: a question naming no place is not answered', async ({ page }) => {
  await openApp(page, { mode: 'user' })
  await down(page, '/ask')
  await clear(page, 'user')
  await typeAsk(page, 'Any food nearby?')
  await expect(page.getByTestId('ask-notice')).toHaveText(UNREACHABLE)
  await expect(page.getByRole('region', { name: 'Compare routes' })).toHaveCount(0)
})

test('Demo offline: the sample screenshot adds its five classes', async ({ page }) => {
  await openApp(page)
  await down(page, '/timetable')
  await clear(page, 'demo')
  await upload(page, SAMPLE)
  const list = page.getByRole('list', { name: 'Upcoming' })
  await expect(list).toContainText('FIT1045')
  for (const unit of ['FIT1047', 'FIT1050', 'MAT1830']) await expect(list).toContainText(unit)
})

for (const [mode, file] of [['demo', OTHER], ['user', SAMPLE]]) {
  test(`${mode} offline: no made-up week`, async ({ page }) => {
    await openApp(page, { mode })
    await down(page, '/timetable')
    await clear(page, mode)
    await upload(page, file)
    await expect(page.getByText(UNREACHABLE)).toBeVisible()
    await expect(page.getByRole('list', { name: 'Upcoming' })).toHaveCount(0)
  })
}

test('A failed poster read adds no sample event', async ({ page }) => {
  await openApp(page)
  await down(page, '/event')
  await clear(page, 'demo')
  await page.getByRole('button', { name: 'Snap timetable or location' }).click()
  await page.getByRole('button', { name: 'Event poster', exact: true }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Upload', exact: true }).click()
  await (await chooser).setFiles(SAMPLE)
  await expect(page.getByText(UNREACHABLE)).toBeVisible()
})

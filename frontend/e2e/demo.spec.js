import { test, expect } from '@playwright/test'
import { openApp, routeVia, shot, overlaps, pinsInView } from './helpers.js'

const TARGETS = ['[aria-label="Compare routes"]', 'button[aria-label^="Weather:"]', 'header button[aria-expanded]', 'button[aria-label="Ask voice assistant"]']

// Demo mode works with /route unreachable: every bundled pair is answered
// from the app itself.
async function blockRoute(page) {
  const calls = []
  await page.route((u) => new URL(u).pathname === '/route', (r) => {
    calls.push(r.request().url())
    return r.abort()
  })
  return calls
}

const BUNDLED = [
  ['Auditorium 2', 'Library', 'aud2-library', /0 m open/],
  ['Auditorium 2', '6307', 'aud2-6307', /m open/],
  ['Auditorium 2', 'Mind Link', 'aud2-mindlink', /m open/],
  ['Lecture Theatre 4108', 'Library', 'b4-library', /m open/],
]

for (const [from, to, name, expected] of BUNDLED) {
  test(`bundled route ${name} works offline`, async ({ page }) => {
    const calls = await blockRoute(page)
    const errors = await openApp(page)
    await routeVia(page, from, to)
    const compare = page.getByRole('region', { name: 'Compare routes' })
    await expect(compare).toBeVisible()
    await expect(compare).toContainText(expected)
    await page.waitForTimeout(1800)
    await shot(page, `demo-route-${name}`)
    expect(calls).toEqual([])
    expect(errors.filter((e) => !e.includes('net::'))).toEqual([])
  })
}

test('Sample week: three classes, each opens its route offline', async ({ page }) => {
  const calls = await blockRoute(page)
  await openApp(page)
  for (const unit of ['FIT1045', 'FIT2004', 'FIT3165']) {
    await page.getByRole('button', { name: 'Close route options' }).click({ force: true }).catch(() => {})
    await page.locator('header button[aria-expanded]').click()
    const list = page.getByRole('list', { name: 'Upcoming' })
    await expect(list).toBeVisible()
    for (const u of ['FIT1045', 'FIT2004', 'FIT3165']) await expect(list).toContainText(u)
    await list.getByRole('listitem').filter({ hasText: unit }).first().click({ force: true })
    await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible()
    await page.waitForTimeout(1500)
    await shot(page, `demo-class-${unit.toLowerCase()}`)
  }
  expect(calls).toEqual([])
})

test('Guided tour: four hints once, Skip, reopen from ?', async ({ page }) => {
  await blockRoute(page)
  await openApp(page, { tour: true })
  const card = page.getByRole('dialog', { name: 'Tip' })
  const texts = [
    'Hot at 2pm. Compare: 46 m in the sun vs 0 m covered.',
    'Clear = fastest way. Hot, rain or haze = least exposed way.',
    'Open your classes. Tap one to find the room.',
    'Ask in Manglish, type or speak.',
  ]
  for (let i = 0; i < texts.length; i++) {
    await expect(card).toContainText(texts[i])
    await page.waitForTimeout(600)
    // The hint never covers an open sheet.
    const sheet = page.getByRole('region', { name: 'Compare routes' })
    const b = await sheet.boundingBox({ timeout: 1000 }).catch(() => null)
    if (b) {
      const a = await card.boundingBox()
      expect(a.y + a.height).toBeLessThanOrEqual(b.y)
    }
    // ...nor its own target (hint 3 also with the classes list open).
    const target = page.locator(TARGETS[i]).first()
    const a = await card.boundingBox()
    expect(overlaps(a, await target.boundingBox())).toBe(false)
    await pinsInView(page, card)
    if (i === 2) {
      // The classes list is a picker over the map: it may cover the route,
      // but never the hint card or the locate button.
      await page.locator(TARGETS[2]).click()
      const list = page.getByRole('list', { name: 'Upcoming' })
      await expect(list).toBeVisible()
      await page.waitForTimeout(700)
      expect(overlaps(await card.boundingBox(), await list.boundingBox())).toBe(false)
      await expect(page.getByRole('button', { name: /Where am I/ })).toBeHidden()
    }
    await shot(page, `demo-tour-${i + 1}`)
    await card.getByRole('button', { name: i === texts.length - 1 ? 'Done' : 'Next' }).click()
  }
  await expect(card).toBeHidden()
  await page.reload()
  await page.waitForTimeout(2500)
  await expect(card).toBeHidden()
  await page.getByRole('button', { name: 'Show tips' }).click()
  await expect(card).toContainText(texts[0])
  await card.getByRole('button', { name: 'Skip' }).click()
  await expect(card).toBeHidden()
})

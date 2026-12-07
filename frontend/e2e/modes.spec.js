import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { openApp, setWeather, routeVia, shot } from './helpers.js'

const ANSWERS = {
  Hot: 'Take the Level 3 bridge, 0 m in the sun',
  Rain: 'Take the Level 3 bridge, 0 m in the rain',
  // Haze counts the roofed, open-sided bridge as exposed.
  Haze: 'Take the Level 3 bridge, 22 m exposed',
}

// Clear re-routes to the Level 1 entrance: the answer describes that walk.
const CLEAR_ANSWER = 'Clear sky, fastest way, 5 m outside'
// User mode's recorded Clear reply goes to the Level 1 entrance: 26.6 m open.
const USER_CLEAR_ANSWER = 'Clear sky, fastest way, 27 m outside'

// Counts GPS calls so Demo mode can prove it never asks for the position.
const countGps = (page) =>
  page.addInitScript(() => {
    window.__gpsCalls = 0
    const geo = navigator.geolocation
    const orig = geo.getCurrentPosition.bind(geo)
    geo.getCurrentPosition = (...a) => {
      window.__gpsCalls++
      return orig(...a)
    }
  })

test('Entry: two choices, choice remembered, Switch mode returns', async ({ page }) => {
  const usage = []
  await page.route((u) => new URL(u).pathname === '/usage', (r) => usage.push(1) || r.fulfill({ status: 204 }))
  await page.goto('/')
  const demo = page.getByRole('button', { name: /Demo mode/ })
  const user = page.getByRole('button', { name: /User mode/ })
  await expect(demo).toContainText('For judges')
  await expect(user).toContainText('Real campus testing')
  expect((await demo.boundingBox()).height).toBeGreaterThan((await user.boundingBox()).height)
  await page.waitForTimeout(700)
  await shot(page, 'modes-entry')
  await demo.click()
  await expect(page.getByRole('button', { name: /Switch mode \(Demo · For judges\)/ })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: /Switch mode \(Demo · For judges\)/ })).toBeVisible()
  await page.getByRole('button', { name: /Switch mode/ }).click()
  await expect(page.getByRole('button', { name: /Demo mode/ })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: /Demo mode/ })).toBeVisible()
  expect(usage).toEqual([])
})

test('Demo mode: hot moment, bridge route, each weather re-routes with its own answer', async ({ page }) => {
  await countGps(page)
  const usage = []
  const errors = await openApp(page, { usage })
  // Judge mode lands on a clean map; the hot moment is the Aud 2 -> Library walk.
  await routeVia(page, 'Auditorium 2', 'Library')
  const compare = page.getByRole('region', { name: 'Compare routes' })
  await expect(compare).toBeVisible()
  await expect(page.getByRole('button', { name: /^Weather: Hot/ })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: ANSWERS.Hot })).toBeVisible()
  await expect(page.getByRole('button', { name: /Covered/ })).toContainText('0 m open')
  await expect(page.getByRole('button', { name: /Fastest/ })).toContainText('5 m open')
  await shot(page, 'modes-demo-hot')
  for (const w of ['Clear', 'Rain', 'Haze', 'Hot']) {
    await setWeather(page, w)
    const answer = w === 'Clear' ? CLEAR_ANSWER : ANSWERS[w]
    await expect(page.getByRole('status').filter({ hasText: answer })).toBeVisible()
    const recommended = w === 'Clear' ? /Fastest/ : w === 'Haze' ? /Mostly indoor/ : /Covered/
    await expect(page.getByRole('button', { name: recommended })).toContainText(w === 'Clear' ? 'Quickest' : w === 'Haze' ? 'Least exposed' : 'Least open')
    await page.waitForTimeout(1800)
    await shot(page, `modes-demo-${w.toLowerCase()}`)
  }
  // Panels never overlap: the HUD ends above the compare sheet.
  const hud = await page.getByRole('button', { name: /Switch mode/ }).boundingBox()
  const sheet = await compare.boundingBox()
  expect(hud.y + hud.height).toBeLessThan(sheet.y)
  expect(await page.evaluate(() => window.__gpsCalls)).toBe(0)
  expect(usage).toEqual([])
  expect(errors).toEqual([])
})

test('User mode: GPS start, empty timetable prompts Snap, usage events logged', async ({ page }) => {
  await countGps(page)
  // Recorded backend replies, keyed "from-to" (Clear goes to the Library's Level 1 entrance).
  const replies = JSON.parse(fs.readFileSync('e2e/fixtures/routes/aud2-library-user.json', 'utf8'))
  await page.route((u) => new URL(u).pathname === '/route', (r) => {
    const q = new URL(r.request().url()).searchParams
    const body = replies[`${q.get('from')}-${q.get('to')}`]
    return body ? r.fulfill({ json: body }) : r.abort()
  })
  const usage = []
  const errors = await openApp(page, { mode: 'user', usage })
  await expect(page.getByRole('button', { name: /Switch mode \(User · Live\)/ })).toBeVisible()
  await expect(page.getByRole('region', { name: "What's in the photo?" })).toBeVisible()
  expect(await page.evaluate(() => window.__gpsCalls)).toBeGreaterThan(0)
  await page.waitForTimeout(600)
  await shot(page, 'modes-user')
  await page.getByRole('button', { name: 'Close' }).first().click({ force: true })

  await setWeather(page, 'Rain')
  await routeVia(page, 'Auditorium 2', 'Library')
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
  // Same weather visuals as Demo mode, driven here by the manual override.
  for (const w of ['Haze', 'Hot', 'Clear', 'Rain']) {
    await setWeather(page, w)
    const answer = w === 'Clear' ? USER_CLEAR_ANSWER : ANSWERS[w]
    await expect(page.getByRole('status').filter({ hasText: answer })).toBeVisible()
    await page.waitForTimeout(1800)
    await shot(page, `modes-user-${w.toLowerCase()}`)
  }
  await page.getByRole('button', { name: /Covered|Fastest/ }).first().click({ force: true })
  const steps = page.getByRole('region', { name: 'Route steps' })
  for (let i = 0; i < 24 && !(await steps.innerText()).includes("You're here"); i++) {
    await page.getByRole('button', { name: /Confirm step \d+ done/ }).click({ force: true })
    await page.waitForTimeout(250)
  }
  const helped = page.getByRole('group', { name: 'Did this help?' })
  await expect(helped).toBeVisible()
  await shot(page, 'modes-user-helped')
  await helped.getByRole('button', { name: 'yes' }).click()
  await expect(helped).toBeHidden()
  await steps.getByRole('button', { name: 'Done' }).click()
  await expect(steps).toBeHidden()

  const names = usage.map((e) => e.event)
  expect(names[0]).toBe('session_start')
  for (const ev of ['route_viewed', 'route_started', 'arrived', 'helped']) expect(names).toContain(ev)
  const viewed = usage.find((e) => e.event === 'route_viewed')
  expect(typeof viewed.props.fastestOpenM).toBe('number')
  expect(usage.find((e) => e.event === 'helped').props).toEqual({ answer: 'yes' })
  const ids = new Set(usage.map((e) => e.sessionId))
  expect(ids.size).toBe(1)
  expect(errors).toEqual([])
})

test.describe('User mode off campus', () => {
  test.use({ geolocation: { latitude: 3.139, longitude: 101.6869 } }) // KL city centre
  test('far away: map stays on campus with a toast', async ({ page }) => {
    await page.route((u) => new URL(u).pathname === '/usage', (r) => r.fulfill({ status: 204 }))
    await page.goto('/?mode=user')
    await expect(page.getByText('Showing Monash Malaysia')).toBeVisible()
    await shot(page, 'modes-user-off-campus')
  })
})

test('Searching 9608 lists the MMDAC Exam Hall first', async ({ page }) => {
  await openApp(page, { mode: 'user' })
  await page.getByRole('button', { name: /Search campus/ }).click()
  await page.getByRole('button', { name: /^From:/ }).click()
  await page.getByLabel('Filter places').fill('9608')
  await expect(page.getByText('MMDAC Exam Hall').first()).toBeVisible()
})

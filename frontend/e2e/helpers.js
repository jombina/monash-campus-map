import { expect } from '@playwright/test'

// Shared helpers for the phone e2e pass. Every ILMU-backed endpoint is intercepted so no test reaches ILMU.
// Tests enter Demo mode via ?mode=demo unless they ask for User mode;
// /usage is captured (never sent) and returned for User mode checks.
export const LIVE_WEATHER = { mode: 'Hot', feelsLike: 36, humidity: 70, pm25: 20, rainInMinutes: null, line: 'Feels like 36°C, stay under cover', source: 'open-meteo', updatedAt: '2026-12-05T14:00:00+08:00' }

// What /timetable reads from the pasted lines in flows.spec. Day names, not fixed
// dates, so no row is ever in the past; neither room is the Demo start.
const cls = (unitCode, day, startTime, endTime, room, lat, lng) =>
  ({ unitCode, day, startTime, endTime, room, building: '6A', level: 3, lat, lng, resolved: true })
const TIMETABLE = {
  items: [
    cls('FIT1045', 'Monday', '11:00', '13:00', '6307', 3.063802, 101.600332),
    cls('FIT1050', 'Tuesday', '14:00', '16:00', '6304', 3.063775, 101.600251),
  ],
  trace: [],
  needsClarification: false,
}

// A real answer naming no places: the route comes from the words asked.
export const ASK_OK = { source: 'ilmu', trace: [] }

// `tour` starts as a first-time visitor (help card and tour both unseen);
// `firstVisit` keeps only the help card unseen.
export async function openApp(page, { ask = ASK_OK, mode = 'demo', usage = [], tour = false, firstVisit = false } = {}) {
  // The guided tour and the help card show once per device; most tests start past them.
  await page.addInitScript(({ tourSeen, tipsSeen }) => {
    if (tourSeen) {
      localStorage.setItem('naung.tourSeen', '1')
      localStorage.setItem('naung.userTourSeen', '1')
    }
    if (tipsSeen) localStorage.setItem('naung.tipsSeen', '1')
  }, { tourSeen: !tour, tipsSeen: !tour && !firstVisit })
  const errors = []
  // Lowest priority: any API call no test answers fails offline here, never
  // reaching the dev proxy (and through it a real backend or ILMU).
  await page.context().route(API, (r) => r.abort())
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  // Context routes, so a test's own page.route for these still wins.
  const answer = (path, json) => page.context().route((u) => new URL(u).pathname === path, (r) => r.fulfill({ json: json() }))
  await answer('/timetable', () => TIMETABLE)
  await answer('/event', () => ({ items: [] }))
  await answer('/events', () => ({ items: [] }))
  await answer('/health', () => ({ status: 'ok' }))
  await answer('/snap', () => ({ ok: false, message: 'ILMU is unreachable' }))
  await page.route((u) => new URL(u).pathname === '/ask', (r) =>
    r.fulfill({ json: ask }),
  )
  await page.route((u) => new URL(u).pathname === '/usage', (r) => {
    usage.push(JSON.parse(r.request().postData() ?? '{}'))
    return r.fulfill({ status: 204 })
  })
  // Live weather (User mode) is fixed so no test depends on Open-Meteo.
  await page.route((u) => new URL(u).pathname === '/weather/now', (r) =>
    r.fulfill({ json: LIVE_WEATHER }),
  )
  await page.route((u) => new URL(u).hostname === 'air-quality-api.open-meteo.com', (r) =>
    r.fulfill({ json: { current: { pm2_5: 12, us_aqi: 50 } } }),
  )
  await page.goto(`/?mode=${mode}`)
  await expect(page.getByRole('button', { name: /Search campus/ })).toBeVisible()
  await page.waitForTimeout(2500)
  return errors
}

// Every path the dev server proxies to the backend (vite.config.js).
const API = (u) => /^\/(route|ask|timetable|events?|snap|health|usage|weather|api)([/]|$)/.test(new URL(u).pathname)

// Judge mode: Snap the sample timetable (answered offline), then wait for the
// Upcoming flash to close.
export async function addSampleWeek(page) {
  await page.route((u) => new URL(u).pathname === '/timetable', (r) => r.abort())
  await page.getByRole('button', { name: 'Snap timetable or location' }).click()
  await page.getByRole('button', { name: 'Timetable', exact: true }).click()
  await page.getByRole('button', { name: /^Sample:/ }).click()
  await page.getByRole('button', { name: 'Use this photo' }).click()
  await expect(page.getByRole('button', { name: /^Classes, \d+ class(es)?$/ })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Upcoming' })).toBeHidden({ timeout: 5000 })
}

// One class at the Library an hour from now, so the next-up card is a
// Library leave-by card. Same day, inside the leave window.
export async function addLibraryClass(page) {
  const at = new Date(Date.now() + 60 * 60 * 1000)
  const hhmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  const day = at.toLocaleDateString('en-US', { weekday: 'long' })
  const item = { unitCode: 'FIT2004', day, startTime: hhmm(at), endTime: hhmm(new Date(at.getTime() + 60 * 60 * 1000)), room: 'Library', building: 'B7', level: 3, lat: 3.064174, lng: 101.600347, resolved: true }
  await page.route((u) => new URL(u).pathname === '/timetable', (r) => r.fulfill({ json: { items: [item], trace: [], needsClarification: false } }))
  await page.getByRole('button', { name: 'Snap timetable or location' }).click()
  await page.getByRole('button', { name: 'Timetable', exact: true }).click()
  await page.getByRole('button', { name: 'Paste' }).click()
  await page.getByLabel('Timetable text').fill('FIT2004 Library')
  await page.getByRole('button', { name: 'Read timetable' }).click()
  await expect(page.getByRole('button', { name: /^Classes, \d+ class(es)?$/ })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Upcoming' })).toBeHidden({ timeout: 5000 })
}

// First visit: the "?" is highlighted with a bubble. Tap through it to the
// card and close that, so the app is as it was.
export async function dismissTips(page) {
  const bubble = page.getByText('Need help getting started? Jom see tips!')
  await expect(bubble).toBeVisible()
  await bubble.click()
  const card = page.getByRole('region', { name: 'What you can do' })
  await expect(card).toBeVisible()
  await card.getByRole('button', { name: 'Close' }).click()
  await expect(card).toBeHidden()
}

export async function setWeather(page, label) {
  const btn = page.getByRole('button', { name: /^Weather:/ })
  for (let i = 0; i < 5; i++) {
    if ((await btn.getAttribute('aria-label')).includes(`Weather: ${label},`)) return
    await btn.click()
  }
  throw new Error(`weather ${label} not reachable`)
}

async function pickIn(page, query) {
  await page.getByLabel('Filter places').fill(query)
  await page.waitForTimeout(300)
  const row = page.getByRole('region', { name: 'Search from and to' }).locator('div.overflow-y-auto > button').first()
  const fallback = page.locator('div.overflow-y-auto > button').first()
  await ((await row.count()) ? row : fallback).click({ force: true })
}

// Search sheet: pick From and To by typed query, then Find route.
export async function routeVia(page, fromQ, toQ) {
  await page.getByRole('button', { name: /Search campus/ }).click()
  await page.getByRole('button', { name: /^From:/ }).click()
  await pickIn(page, fromQ)
  // After picking From, an empty To is already the text box.
  const toRow = page.getByRole('button', { name: /^To:/ })
  if (await toRow.count()) await toRow.click()
  await pickIn(page, toQ)
  await page.getByRole('button', { name: /Find route/ }).click()
}

export const shot = (page, name) => page.screenshot({ path: `e2e/screenshots/${test_project(page)}-${name}.png` })
const test_project = (page) => `${page.viewportSize().width}`

export const overlaps = (a, b) => !!a && !!b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

// Start and end pins sit in the map area the overlays leave open: below the
// top HUD and above the bottom sheets/dock (and above `extra`, e.g. a tour card).
export async function pinsInView(page, extra) {
  await page.waitForTimeout(2200) // camera fly
  const hud = await page.locator('header').locator('xpath=..').boundingBox()
  const bottom = await page.getByRole('button', { name: 'Ask voice assistant' }).locator('xpath=ancestor::div[contains(@class,"z-20")][1]').boundingBox()
  let floor = bottom.y
  let ceiling = hud.y + hud.height
  if (extra) {
    const e = await extra.boundingBox().catch(() => null)
    const mid = page.viewportSize().height / 2
    if (e && e.y + e.height / 2 < mid) ceiling = Math.max(ceiling, e.y + e.height)
    else if (e) floor = Math.min(floor, e.y)
  }
  const pins = page.locator('.maplibregl-marker').filter({ has: page.locator('text=place') }).or(page.locator('.maplibregl-marker').filter({ has: page.locator('div[style*="FF8A7A"]') }))
  const n = await pins.count()
  expect(n).toBeGreaterThanOrEqual(1)
  for (let i = 0; i < n; i++) {
    const b = await pins.nth(i).boundingBox()
    if (!b) continue
    const cy = b.y + b.height / 2
    expect(cy).toBeGreaterThan(ceiling)
    expect(cy).toBeLessThan(floor)
  }
}

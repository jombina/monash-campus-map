import { expect } from '@playwright/test'

// Shared helpers for the phone e2e pass. /ask is always intercepted so no test reaches ILMU.
// Tests enter Demo mode via ?mode=demo unless they ask for User mode;
// /usage is captured (never sent) and returned for User mode checks.
export const LIVE_WEATHER = { mode: 'Hot', feelsLike: 36, humidity: 70, pm25: 20, rainInMinutes: null, line: 'Feels like 36°C, stay under cover', source: 'open-meteo', updatedAt: '2026-12-05T14:00:00+08:00' }

export async function openApp(page, { ask = 'block', mode = 'demo', usage = [], tour = false } = {}) {
  // The guided tour shows once per device; most tests start past it.
  if (!tour) await page.addInitScript(() => localStorage.setItem('naung.tourSeen', '1'))
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route((u) => new URL(u).pathname === '/ask', (r) =>
    r.fulfill({ json: ask === 'block' ? { fallback: true, trace: [] } : ask }),
  )
  await page.route((u) => new URL(u).pathname === '/usage', (r) => {
    usage.push(JSON.parse(r.request().postData() ?? '{}'))
    return r.fulfill({ status: 204 })
  })
  // Live weather (User mode) is fixed so no test depends on Open-Meteo.
  await page.route((u) => new URL(u).pathname === '/weather/now', (r) =>
    r.fulfill({ json: LIVE_WEATHER }),
  )
  await page.goto(`/?mode=${mode}`)
  await expect(page.getByRole('button', { name: /Search campus/ })).toBeVisible()
  await page.waitForTimeout(2500)
  return errors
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
  await page.getByRole('button', { name: /^To:/ }).click()
  await pickIn(page, toQ)
  await page.getByRole('button', { name: /Find route/ }).click()
}

export const shot = (page, name) => page.screenshot({ path: `e2e/screenshots/${test_project(page)}-${name}.png` })
const test_project = (page) => `${page.viewportSize().width}`

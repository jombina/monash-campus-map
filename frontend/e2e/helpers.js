import { expect } from '@playwright/test'

// Shared helpers for the phone e2e pass. /ask is always intercepted so no test reaches ILMU.
export async function openApp(page, { ask = 'block' } = {}) {
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route((u) => new URL(u).pathname === '/ask', (r) =>
    r.fulfill({ json: ask === 'block' ? { fallback: true, trace: [] } : ask }),
  )
  await page.goto('/')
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

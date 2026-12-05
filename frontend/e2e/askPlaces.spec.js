import { test, expect } from '@playwright/test'
import { openApp, ASK_OK } from './helpers.js'

const walk = {
  segments: [{ coords: [[101.600332, 3.063802], [101.599959, 3.064172]], level: 3, covered: true }],
  distanceM: 60, walkMin: 1, openM: 0, coveredM: 60, steps: [],
}

test('Ask: a rojak sentence fills From and To, then Find route routes', async ({ page }) => {
  await openApp(page, { mode: 'user', ask: ASK_OK })
  const routes = []
  await page.route((u) => new URL(u).pathname === '/route', (r) => {
    routes.push(new URL(r.request().url()).search)
    return r.fulfill({ json: { fastest: walk, covered: null } })
  })
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await page.getByLabel('Ask a question').fill("I'm in 6307 how are Jalan to Audi 2")
  await page.getByRole('button', { name: 'Send question' }).click()

  await expect(page.getByRole('button', { name: 'From: Room 6307' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'To: Auditorium 2' })).toBeVisible()
  expect(routes).toEqual([])
  await page.getByRole('button', { name: /Find route/ }).click()
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
  expect(routes.join()).toContain('1000776134')
  expect(routes.join()).toContain('1000776049')
})

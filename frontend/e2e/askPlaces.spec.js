import { test, expect } from '@playwright/test'
import { openApp, ASK_OK } from './helpers.js'

const walk = {
  segments: [{ coords: [[101.600332, 3.063802], [101.599959, 3.064172]], level: 3, covered: true }],
  distanceM: 60, walkMin: 1, openM: 0, coveredM: 60, steps: [],
}

test('Ask: a rojak sentence naming From and To routes at once', async ({ page }) => {
  await openApp(page, { mode: 'user', ask: ASK_OK })
  const routes = []
  await page.route((u) => new URL(u).pathname === '/route', (r) => {
    routes.push(new URL(r.request().url()).search)
    return r.fulfill({ json: { fastest: walk, covered: null } })
  })
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await page.getByLabel('Ask a question').fill("I'm in 6307 how are Jalan to Audi 2")
  await page.getByRole('button', { name: 'Send question' }).click()

  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
  expect(routes.join()).toContain('1000776134')
  expect(routes.join()).toContain('1000776049')
})

test('Ask: a rain word with one place routes at once and answers in the rain', async ({ page }) => {
  await openApp(page)
  await page.route((u) => new URL(u).pathname === '/route', (r) => r.fulfill({ json: { fastest: { ...walk, coveredM: 60, openM: 0, openMetres: 0 }, covered: null } }))
  await page.getByRole('button', { name: /Ask voice assistant/ }).click()
  await page.getByLabel('Ask a question').fill('Hujan, how to go 6307 tak basah?')
  await page.getByRole('button', { name: 'Send question' }).click()

  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible({ timeout: 30000 })
  await expect(page.getByRole('button', { name: /Find route/ })).toHaveCount(0)
  await expect(page.getByText(/in the rain/).first()).toBeVisible()
  await expect(page.getByText('Panas! Stay in the shade.')).toHaveCount(0)
})

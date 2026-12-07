import { test, expect } from '@playwright/test'
import { openApp, routeVia, shot } from './helpers.js'

// Zoom onto the route and read the labels MapLibre actually placed.
async function placedLabels(page) {
  await page.evaluate(async () => {
    const map = window.__naungMap
    const f = (await map.getSource('route-labels').getData()).features
    const lng = f.reduce((s, x) => s + x.geometry.coordinates[0], 0) / f.length
    const lat = f.reduce((s, x) => s + x.geometry.coordinates[1], 0) / f.length
    map.jumpTo({ center: [lng, lat], zoom: 18.6, padding: { top: 0, bottom: 0, left: 0, right: 0 } })
    await new Promise((r) => map.once('idle', r))
  })
  await page.waitForTimeout(800)
  return page.evaluate(() => {
    const map = window.__naungMap
    const read = (layer) =>
      map.queryRenderedFeatures({ layers: [layer] }).map((f) => {
        const p = map.project(f.geometry.coordinates)
        return { label: f.properties.label, kind: f.properties.kind, x: p.x, y: p.y }
      })
    return { ends: read('route-labels-ends'), rooms: read('route-labels-rooms') }
  })
}

// Core box of a placed label. Start/end sit below their pin (text-offset
// 1.6em at 13 px); room labels use variable anchors, so only their centre
// core is checked. MapLibre's own collision keeps the full pills apart.
const box = (l) =>
  l.kind === 'start' || l.kind === 'end'
    ? { x: l.x - l.label.length * 3, y: l.y + 21, w: l.label.length * 6, h: 14 }
    : { x: l.x - l.label.length * 1.5, y: l.y - 4, w: l.label.length * 3, h: 8 }
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

async function checkRoute(page, name) {
  await page.getByRole('button', { name: 'Close route options' }).click({ force: true })
  await page.waitForTimeout(2500) // the camera re-fits to the freed space first
  const { ends, rooms } = await placedLabels(page)
  await shot(page, `labels-${name}`)
  expect(ends.map((e) => e.kind).sort()).toEqual(['end', 'start'])
  expect(ends.every((e) => e.label.includes(' · L'))).toBe(true)
  const unique = [...new Map(rooms.map((r) => [r.label, r])).values()]
  expect(unique.length).toBeGreaterThanOrEqual(3)
  expect(unique.length + ends.length).toBeLessThanOrEqual(12)
  const all = [...unique, ...ends]
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(overlaps(box(all[i]), box(all[j]))).toBe(false)
}

test('Route labels: Aud 2 -> Library shows start, end and rooms on the route', async ({ page }) => {
  const errors = await openApp(page)
  await routeVia(page, 'Auditorium 2', 'Library')
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible()
  await page.waitForTimeout(1500)
  await checkRoute(page, 'aud2-library')
  expect(errors).toEqual([])
})

test('Route labels: Aud 2 -> 6307', async ({ page }) => {
  await openApp(page)
  await routeVia(page, 'Auditorium 2', '6307')
  await expect(page.getByRole('region', { name: 'Compare routes' })).toBeVisible()
  await page.waitForTimeout(1500)
  await checkRoute(page, 'aud2-6307')
})

test('No route: no extra labels', async ({ page }) => {
  await openApp(page, { mode: 'user' })
  await page.waitForFunction(() => window.__naungMap?.getSource('route-labels'))
  const n = await page.evaluate(async () => (await window.__naungMap.getSource('route-labels').getData()).features.length)
  expect(n).toBe(0)
})

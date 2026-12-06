import { test } from 'node:test'
import assert from 'node:assert/strict'
import { currentLegPoints, fitPadding, pointAlong, withStepStates } from './stepFocus.js'
import { stepLines } from './toGeoJson.js'

const p = (lng, lat) => ({ lng, lat })
const steps = [
  { points: [p(0, 0), p(1, 0)], covered: true },
  { points: [p(1, 0), p(1, 1)], covered: false },
  { point: p(1, 1) },
  { points: [p(1, 1), p(2, 1)], covered: true },
]

test('steps before the current one are done, later ones next', () => {
  assert.deepEqual(withStepStates(steps, 1, false).map((s) => s.state), ['done', 'current', 'next', 'next'])
  assert.deepEqual(withStepStates(steps, 1, true).map((s) => s.state), ['done', 'done', 'done', 'done'])
})

test('step lines carry each step state and skip steps without a line', () => {
  const fc = stepLines(withStepStates(steps, 1, false))
  assert.deepEqual(fc.features.map((f) => f.properties.state), ['done', 'current', 'next'])
  assert.deepEqual(fc.features[1].geometry.coordinates, [[1, 0], [1, 1]])
})

test('camera leg is the current step plus the next start', () => {
  assert.deepEqual(currentLegPoints(steps, 1, false), [p(1, 0), p(1, 1), p(1, 1)])
  assert.deepEqual(currentLegPoints(steps, 0, false), [p(0, 0), p(1, 0), p(1, 0), p(1, 1)])
  assert.equal(currentLegPoints(steps, 1, true), null)
  assert.equal(currentLegPoints([], 0, false), null)
})

test('padding is kept when it fits', () => {
  assert.deepEqual(fitPadding({ top: 200, bottom: 390 }, 844, 40), { top: 200, bottom: 390, left: 40, right: 40 })
})

test('padding shrinks so a tall sheet still leaves map visible', () => {
  const pad = fitPadding({ top: 200, bottom: 600 }, 740, 40)
  assert.ok(pad.top + pad.bottom <= 740 - 120)
  assert.ok(Number.isFinite(pad.top) && Number.isFinite(pad.bottom))
  assert.deepEqual(fitPadding({ top: 10, bottom: 10 }, 0, 40), { top: 0, bottom: 0, left: 40, right: 40 })
})

test('pointAlong walks the polyline by length', () => {
  const line = [p(0, 0), p(2, 0), p(2, 2)]
  assert.deepEqual(pointAlong(line, 0), p(0, 0))
  assert.deepEqual(pointAlong(line, 0.25), p(1, 0))
  assert.deepEqual(pointAlong(line, 0.75), p(2, 1))
  assert.deepEqual(pointAlong(line, 1), p(2, 2))
  assert.deepEqual(pointAlong([p(3, 3)], 0.5), p(3, 3))
  assert.equal(pointAlong([], 0.5), null)
})

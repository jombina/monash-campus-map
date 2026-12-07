import test from 'node:test'
import assert from 'node:assert/strict'
import { GUIDES, guideSteps, stepText } from './guides.js'
import { coachSide, coachOffset } from './guideLayout.js'

test('step counts match the brief', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(GUIDES).map(([k, v]) => [k, v.length])), { search: 4, classes: 3, timetable: 3, locate: 3, event: 3, ask: 2, weather: 2 })
})

test('every step has one short line and a target', () => {
  for (const steps of Object.values(GUIDES)) {
    for (const s of steps) {
      assert.ok(s.target && s.text.length < 80)
    }
  }
  assert.deepEqual(guideSteps('nope'), [])
})

test('snap guides go Snap, option, photo or upload', () => {
  const [a, b, c] = GUIDES.locate
  assert.match(a.target, /Snap/)
  assert.equal(b.target, '[data-guide="snap-locate"]')
  assert.equal(c.target, '[data-guide="snap-source"]')
})

test('weather text names the weather', () => {
  assert.match(stepText(GUIDES.weather[1], { weather: 'Rain' }), /Now Rain\./)
})

test('coach card takes the roomier side', () => {
  assert.equal(coachSide({ top: 700, bottom: 760 }, 844), 'above')
  assert.equal(coachSide({ top: 10, bottom: 60 }, 844), 'below')
  assert.ok(coachOffset({ top: 10, bottom: 60 }, 844).top >= 60)
  assert.ok(coachOffset({ top: 700, bottom: 760 }, 844).bottom >= 844 - 700)
})


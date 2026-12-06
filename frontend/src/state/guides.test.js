import test from 'node:test'
import assert from 'node:assert/strict'
import { GUIDES, guideSteps, stepText } from './guides.js'
import { coachSide, coachOffset } from './guideLayout.js'
import { reentrance } from './libraryEntrance.js'
import { LIBRARY_L1, LIBRARY_L3 } from '../data/places.js'

test('step counts match the brief', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(GUIDES).map(([k, v]) => [k, v.length])), { timetable: 3, locate: 3, event: 3, ask: 2, weather: 2 })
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

test('Library entrance follows the weather, other places stay', () => {
  assert.equal(reentrance(LIBRARY_L3, 'Clear')?.id, LIBRARY_L1.id)
  assert.equal(reentrance(LIBRARY_L1, 'Hot')?.id, LIBRARY_L3.id)
  assert.equal(reentrance(LIBRARY_L3, 'Hot'), null)
  assert.equal(reentrance({ id: 'x' }, 'Hot'), null)
})

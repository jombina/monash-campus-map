import { test } from 'node:test'
import assert from 'node:assert/strict'
import { leaveBy, coveredWalkMinutes, leaveLabel, leaveNowLabel, coveredLabel, rainWithinWalk } from './leaveBy.js'

// Fixed UTC times so the expected labels hold wherever the tests run
// (timeLabel formats in Asia/Kuala_Lumpur: 11:00 UTC is 19:00 KL).
const at = (h, m) => new Date(Date.UTC(2026, 0, 5, h, m, 0))

test('leaveBy subtracts the walk and a 2-minute buffer', () => {
  assert.deepEqual(leaveBy(at(11, 0), 9), at(10, 49))
  assert.deepEqual(leaveBy(at(11, 0), 9, 0), at(10, 51))
})

test('leaveBy defaults: 8-minute walk, 2-minute buffer', () => {
  assert.deepEqual(leaveBy(at(11, 0)), at(10, 50))
})

test('leaveBy clamps the walk to a whole minute of at least 1', () => {
  assert.deepEqual(leaveBy(at(11, 0), 0), at(10, 57)) // min 1 + buffer 2
  assert.deepEqual(leaveBy(at(11, 0), 8.4), at(10, 50)) // rounds to 8
  assert.deepEqual(leaveBy(at(11, 0), -5), at(10, 57))
  assert.deepEqual(leaveBy(at(11, 0), NaN), at(10, 50)) // falls back to 8
  assert.deepEqual(leaveBy(at(11, 0), undefined), at(10, 50))
  assert.deepEqual(leaveBy(at(11, 0), null), at(10, 50))
})

test('coveredWalkMinutes: distance / 1.2 m/s, rounded up, at least 1', () => {
  assert.equal(coveredWalkMinutes({ totalMetres: 648 }), 9) // 648/72 = 9 exactly
  assert.equal(coveredWalkMinutes({ totalMetres: 649 }), 10) // 9.01 -> ceil
  assert.equal(coveredWalkMinutes({ totalMetres: 60 }), 1) // 50 s -> 1
  assert.equal(coveredWalkMinutes({ totalMetres: 20 }), 1) // below 1 min -> floor at 1
  assert.equal(coveredWalkMinutes({ totalMetres: 0 }), null)
  assert.equal(coveredWalkMinutes({ totalMetres: -5 }), null)
  assert.equal(coveredWalkMinutes({}), null)
  assert.equal(coveredWalkMinutes(null), null)
})

const CLS = { kind: 'class', title: 'FIT1045', start: at(11, 0) }
const EVT = { kind: 'event', title: 'Meetup', start: at(11, 0) }

test('leaveLabel composes time and covered minutes', () => {
  assert.equal(leaveLabel(CLS, 9), 'Leave 18:49 · covered 9 min')
})

test('leaveLabel keeps the default walk when minutes are unknown', () => {
  assert.equal(leaveLabel(CLS, null), 'Leave 18:50') // 8 + 2
  assert.equal(leaveLabel(CLS), 'Leave 18:50')
})

test('leaveLabel is null for events and missing items', () => {
  assert.equal(leaveLabel(EVT, 9), null)
  assert.equal(leaveLabel(null, 9), null)
})

test('coveredLabel rounds and floors; null when unknown', () => {
  assert.equal(coveredLabel(9), 'covered 9 min')
  assert.equal(coveredLabel(9.4), 'covered 9 min')
  assert.equal(coveredLabel(null), null)
})

test('leaveNowLabel always says now, covered minutes only when known', () => {
  assert.equal(leaveNowLabel(9), 'Leave now · covered 9 min')
  assert.equal(leaveNowLabel(null), 'Leave now')
})

test('rainWithinWalk: rain now or within the walk minutes', () => {
  assert.equal(rainWithinWalk({ mode: 'Rain', line: 'Raining' }, 9), true)
  assert.equal(rainWithinWalk({ mode: 'Clear', line: 'Rain in 9 min, leave now' }, 9), true)
  assert.equal(rainWithinWalk({ mode: 'Clear', line: 'Rain in 10 min' }, 9), false)
  assert.equal(rainWithinWalk({ mode: 'Clear', line: 'Rain in 15 min, leave now' }, null), false) // 15 > 8
  assert.equal(rainWithinWalk({ mode: 'Clear', line: 'Rain in 5 min' }, null), true) // 5 <= 8
  assert.equal(rainWithinWalk({ mode: 'Clear', line: 'Clear sky' }, 9), false)
  assert.equal(rainWithinWalk(null, 9), false)
})

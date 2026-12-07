import test from 'node:test'
import assert from 'node:assert/strict'
import { withHaze } from './liveHaze.js'

const hot = { mode: 'Hot', line: 'Feels like 36' }
const rain = { mode: 'Rain', line: 'Rain in 15 min' }

test('PM2.5 at or above 55 ug/m3 (Malaysia API unhealthy band, APIMS) turns Hot into Haze', () => {
  assert.equal(withHaze(hot, 55).mode, 'Haze')
  assert.equal(withHaze(hot, 56).mode, 'Haze')
  assert.equal(withHaze({ mode: 'Clear' }, 80).mode, 'Haze')
})

test('PM2.5 below 55 leaves the weather unchanged', () => {
  assert.equal(withHaze(hot, 54.9), hot)
  assert.equal(withHaze(hot, 10), hot)
})

test('rain wins over haze', () => {
  assert.equal(withHaze(rain, 200), rain)
})

test('failed air-quality reading (null/NaN) keeps current behaviour', () => {
  assert.equal(withHaze(hot, null), hot)
  assert.equal(withHaze(hot, NaN), hot)
  assert.equal(withHaze(null, 90), null)
})

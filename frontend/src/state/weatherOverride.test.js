import test from 'node:test'
import assert from 'node:assert/strict'
import { FOLLOW_LIVE, MANUAL, followsLive, modeOnReturn } from './weatherOverride.js'

test('live readings apply until the student overrides', () => {
  assert.equal(followsLive(FOLLOW_LIVE, 'Rain'), true)
  assert.equal(followsLive(MANUAL, 'Rain'), false)
  assert.equal(followsLive(FOLLOW_LIVE, null), false)
})

test('returning to live applies the latest reading, or nothing yet', () => {
  assert.equal(modeOnReturn({ mode: 'Hot', line: 'x' }), 'Hot')
  assert.equal(modeOnReturn(null), null)
})

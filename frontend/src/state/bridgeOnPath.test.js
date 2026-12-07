import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bridgeAt, tagBridges } from './bridgeOnPath.js'

const a = { lng: 101.6008654, lat: 3.0641496, floor: 3, indoor: true, covered: false }
const b = { lng: 101.6010602, lat: 3.0641468, floor: 3, indoor: true, covered: false }

test('the B5-B3 Level 3 deck is found in both walking directions', () => {
  assert.equal(bridgeAt(a, b)?.id, 'bridge-b5-b3-l3')
  assert.equal(bridgeAt(b, a)?.id, 'bridge-b5-b3-l3')
})

test('the same spot on another floor is not a bridge', () => {
  assert.equal(bridgeAt({ ...a, floor: 1 }, { ...b, floor: 1 }), null)
})

test('a bridge stretch becomes a roofed crossing', () => {
  const [, t] = tagBridges([a, b])
  assert.equal(t.covered, true)
  assert.equal(t.indoor, false)
})

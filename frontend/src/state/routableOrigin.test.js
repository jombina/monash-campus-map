import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CANTEEN, nearestPlace } from '../data/places.js'
import { routableOrigin } from './routableOrigin.js'

test('A05: "Your location" with no id routes from the snapped origin (a real place id)', () => {
  const snapped = { ...CANTEEN, name: 'Your location' }
  const from = routableOrigin({ name: 'Your location', sub: 'Level 1' }, () => snapped)
  assert.equal(from.id, CANTEEN.id)
})

test('A05: a bare position becomes its nearest mapped place', () => {
  const from = routableOrigin({ name: 'Your location', lat: 3.06417, lng: 101.59996 }, () => null)
  assert.equal(from.id, nearestPlace(3.06417, 101.59996).id)
  assert.equal(from.name, 'Your location')
})

test('A05: a picked place keeps its own id', () => {
  assert.equal(routableOrigin(CANTEEN, () => null), CANTEEN)
  assert.equal(routableOrigin(null, () => CANTEEN), null)
})

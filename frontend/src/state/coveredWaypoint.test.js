import test from 'node:test'
import assert from 'node:assert/strict'
import { coveredWaypoint, coveredStops, leastOpenLeg, joinLegs, joinedOption, B3_LEVEL3_BRIDGE_END, B3_GUARD_DOOR } from './coveredWaypoint.js'
import { places, LIBRARY_L3, nearestPlace } from '../data/places.js'

const GUARD = { id: '1001888937', name: 'Guard House', sub: 'Outdoor', building: null, lat: 3.064866, lng: 101.600948, level: 1 }
// The Guard House as place search returns it (a poiIndex row).
const GUARD_ROW = { id: '1001888937', key: 'poi-1001888937', name: 'Guard House', sub: 'Outdoor · Level 1', building: 'Outdoor', level: 1, lat: 3.064866, lng: 101.600948 }
const ROOM_6307 = places.find((p) => p.name === 'Room 6307')
const FIELD = places.find((p) => p.name === 'Sports Field')
const B3 = { id: 'x', name: 'Room 3327', building: 'B3', lat: 3.064232, lng: 101.601141, level: 3 }

test('an outdoor start or end by B3 goes through the B3 Level 3 bridge end', () => {
  assert.equal(coveredWaypoint(GUARD, LIBRARY_L3), B3_LEVEL3_BRIDGE_END)
  assert.equal(coveredWaypoint(LIBRARY_L3, GUARD), B3_LEVEL3_BRIDGE_END)
})

test('no waypoint far from B3, inside B3, or between two outdoor spots', () => {
  assert.equal(coveredWaypoint(FIELD, LIBRARY_L3), null)
  assert.equal(coveredWaypoint(GUARD, B3), null)
  assert.equal(coveredWaypoint(GUARD, FIELD), null)
  assert.equal(coveredWaypoint(LIBRARY_L3, B3), null)
})

const seg = (coords, metres, floor, indoor) => ({ coords, metres, seconds: metres, floor, indoor })

test('the out-and-back to the waypoint door is dropped and metres are summed', () => {
  const a = [seg([[0, 0], [1, 0]], 50, 0, false), seg([[1, 0], [2, 0]], 10, 3, true), seg([[2, 0], [3, 0]], 4, 3, true)]
  const b = [seg([[3, 0], [2, 0]], 4, 3, true), seg([[2, 0], [2, 1]], 30, 3, true)]
  assert.equal(joinLegs(a, b).length, 3)
  const o = joinedOption({ segments: a }, { segments: b })
  assert.equal(o.type, 'covered')
  assert.equal(o.totalMetres, 90)
  assert.equal(o.openMetres, 50)
  assert.equal(o.indoorMetres, 40)
  assert.deepEqual(o.floors, [0, 3])
})

test('Guard House to and from B6 goes in through B3 and over the Level 3 bridge', () => {
  for (const guard of [GUARD, GUARD_ROW]) {
    assert.equal(coveredWaypoint(guard, ROOM_6307), B3_LEVEL3_BRIDGE_END)
    assert.equal(coveredWaypoint(ROOM_6307, guard), B3_LEVEL3_BRIDGE_END)
  }
})

test('each leg keeps the option with fewer open metres', () => {
  const out = { segments: [seg([[0, 0], [1, 0]], 72, 0, false)], openMetres: 72 }
  const inside = { segments: [seg([[0, 0], [1, 0]], 90, 3, true)], openMetres: 0 }
  assert.equal(leastOpenLeg({ fastest: out, covered: inside }), inside)
  assert.equal(leastOpenLeg({ fastest: inside, covered: null }), inside)
  assert.equal(leastOpenLeg(null), null)
})

test('GPS at the Guard House maps to the Guard House, so Covered goes via B3', () => {
  const here = nearestPlace(3.06487, 101.60094)
  assert.equal(here.name, 'Guard House')
  assert.equal(coveredWaypoint(here, ROOM_6307), B3_LEVEL3_BRIDGE_END)
  // "Where am I" relabels sub as "Level 1"; the start must stay outdoor.
  assert.equal(coveredWaypoint({ ...here, sub: 'Level 1', lat: 3.06487, lng: 101.60094 }, ROOM_6307), B3_LEVEL3_BRIDGE_END)
})

test('Covered tries the Guard House door first from the Guard House, last when ending there', () => {
  assert.deepEqual(coveredStops(GUARD, ROOM_6307), [[B3_LEVEL3_BRIDGE_END], [B3_GUARD_DOOR, B3_LEVEL3_BRIDGE_END]])
  assert.deepEqual(coveredStops(ROOM_6307, GUARD), [[B3_LEVEL3_BRIDGE_END], [B3_LEVEL3_BRIDGE_END, B3_GUARD_DOOR]])
  assert.deepEqual(coveredStops(FIELD, LIBRARY_L3), [])
})

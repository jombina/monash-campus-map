import { test } from 'node:test'
import assert from 'node:assert/strict'
import { routeLabels, roomText, distToSegmentM, MAX_LABELS } from './routeLabels.js'

const LAT = 3.064
const room = (code, lng, lat, floor = 1, extra = {}) => ({
  type: 'Feature',
  properties: { code, name: null, building: 'B6A', floor, kind: 'room', ...extra },
  geometry: { type: 'Polygon', coordinates: [[[lng, lat], [lng + 0.00001, lat], [lng + 0.00001, lat + 0.00001], [lng, lat + 0.00001], [lng, lat]]] },
})
const fc = (...features) => ({ type: 'FeatureCollection', features })
const path = [
  { lng: 101.6, lat: LAT, floor: 1 },
  { lng: 101.6005, lat: LAT, floor: 1 },
  { lng: 101.6008, lat: LAT, floor: 3 },
  { lng: 101.601, lat: LAT, floor: 3 },
]
const from = { name: 'Auditorium 2', building: 'B6A', level: 1, lng: 101.6, lat: LAT }
const to = { name: 'Library', building: 'B7', level: 3, lng: 101.601, lat: LAT }
const labels = (r) => r.features.map((f) => f.properties.label)

test('no route: nothing to label', () => {
  assert.equal(routeLabels(null, fc(room('6101', 101.6, LAT))).features.length, 0)
  assert.equal(routeLabels([path[0]], fc(room('6101', 101.6, LAT))).features.length, 0)
})

test('start and end always present, end first, with building · level · name', () => {
  const r = routeLabels(path, fc(), { from, to })
  assert.deepEqual(labels(r), ['B7 · L3 · Library', 'B6A · L1 · Auditorium 2'])
  assert.deepEqual(r.features.map((f) => f.properties.rank), [0, 1])
})

test('class destinations show their place, not the unit code', () => {
  const r = routeLabels(path, fc(), { from, to: { ...to, name: 'FIT1045', sub: 'B7 · L3 · Library' } })
  assert.equal(r.features[0].properties.label, 'B7 · L3 · Library')
})

test('rooms within 20 m on the matching floor only', () => {
  const near = 10 / 111320
  const far = 40 / 111320
  const r = routeLabels(
    path,
    fc(
      room('6102', 101.6002, LAT + near, 1),
      room('6302', 101.6002, LAT + near, 3), // wrong floor for that stretch
      room('7305', 101.6009, LAT + near, 3),
      room('6199', 101.6002, LAT + far, 1), // too far
    ),
    { from, to },
  )
  assert.deepEqual(labels(r).slice(2).sort(), ['6102', '7305'])
})

test('service rooms, lifts and duplicates are skipped; names beat codes', () => {
  const near = 5 / 111320
  const r = routeLabels(
    path,
    fc(
      room('73-VD01', 101.6001, LAT + near),
      room('M6101', 101.6001, LAT + near),
      room('Lift', 101.6001, LAT + near, 1, { kind: 'elevator' }),
      room('6110', 101.6001, LAT + near, 1, { name: 'Study Hub' }),
      room('6111', 101.6003, LAT + near, 1, { name: 'Study Hub' }),
    ),
  )
  assert.deepEqual(labels(r), ['Study Hub'])
})

test('shops rank after rooms, capped at MAX_LABELS', () => {
  const near = 5 / 111320
  const many = Array.from({ length: 20 }, (_, i) => room(`61${String(i).padStart(2, '0')}`, 101.6 + i * 0.00002, LAT + near))
  const r = routeLabels(path, fc(room('6121', 101.6001, LAT, 1, { name: 'Maybank' }), ...many), { from, to })
  assert.equal(r.features.length, MAX_LABELS)
  assert.ok(!labels(r).includes('Maybank'))
  const few = routeLabels(path, fc(room('6121', 101.6001, LAT, 1, { name: 'Maybank' }), many[0]))
  assert.deepEqual(few.features.map((f) => f.properties.kind), ['room', 'shop'])
})

test('roomText cleans MazeMap kiosk codes', () => {
  assert.equal(roomText({ code: '6109\nSW006B016109\n6108-Kiosk 8 - Rice On', name: null }), 'Kiosk 8 - Rice On')
  assert.equal(roomText({ code: '6307', name: null }), '6307')
})

test('distance to segment', () => {
  const d = distToSegmentM([101.6, LAT + 10 / 111320], [101.6, LAT], [101.601, LAT])
  assert.ok(Math.abs(d - 10) < 0.01)
})

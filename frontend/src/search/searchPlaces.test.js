import { test } from 'node:test'
import assert from 'node:assert/strict'
import rows from '../data/poiIndex.json' with { type: 'json' }
import { places } from '../data/places.js'
import { searchPlaces } from './searchPlaces.js'

const find = (q) => searchPlaces(places, rows, q)

test('rooms are found by code, including the door-sign form', () => {
  for (const q of ['6308', '6A-3-6308']) assert.deepEqual([find(q)[0].name, find(q)[0].id], ['Room 6308', '1000776143'])
  assert.ok(find('6202')[0].name.includes('6202'))
  assert.ok(find('4108')[0].name.includes('4108'))
})

test('titles and named points are found, exact name first', () => {
  assert.equal(find('auditorium 1')[0].name, 'Auditorium 1')
  for (const q of ['Lecture Theatre 4108', 'Active Learning Classroom', 'Plenary', 'Computer labs', 'toilet', 'maybank', 'lift', 'prayer', 'kk mart', 'owl']) {
    assert.ok(find(q).length > 0, q)
  }
})

test('at most eight, readable names, nothing for an unknown place', () => {
  assert.equal(find('toilet').length, 8)
  assert.ok(rows.every((r) => !r[1].includes('_') && !r[1].includes('\n')))
  assert.deepEqual(find('zzzz'), [])
})

test('without the full list only the given places are searched', () => {
  assert.deepEqual(searchPlaces(places, null, '6308'), [])
})

test('9608 resolves to the MMDAC Exam Hall first', () => {
  assert.equal(find('9608')[0].name, 'MMDAC Exam Hall')
  assert.equal(find('room 9608')[0].id, '1000772258')
})

test('classrooms whose sign code only lives in the MazeMap identifier are found by that code', () => {
  for (const [q, building, level, name] of [
    ['6405', 'B6A', 4, 'Active Learning Classroom 6405'],
    ['2101', 'B2', 1, 'Plenary'],
    ['6307', 'B6A', 3, '6307'],
    ['9405', 'B9', 4, '9405'],
  ]) {
    const top = find(q)[0]
    assert.deepEqual([top.building, top.level], [building, level], q)
    assert.ok(top.name.includes(name) && !top.name.startsWith('Toilet'), `${q}: ${top.name}`)
  }
  assert.ok(find('M6405').some((r) => r.name.startsWith('Toilet')))
})

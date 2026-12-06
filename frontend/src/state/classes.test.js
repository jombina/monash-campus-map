import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classTitle, withKeys, applyClassEdits, newClassKey, placePatch, draftFromUnread } from './classes.js'

test('classTitle shows the activity type next to the unit', () => {
  assert.equal(classTitle({ unitCode: 'FIT1058', type: 'Applied' }), 'FIT1058 · Applied')
  assert.equal(classTitle({ unitCode: 'FIT1058', type: 'Class', unitName: 'Workshop' }), 'FIT1058 · Workshop')
  assert.equal(classTitle({ unitCode: 'FIT1058', type: 'Class', unitName: 'FIT1058' }), 'FIT1058')
  assert.equal(classTitle({ unitCode: 'FIT1058', unitName: 'fit1058' }), 'FIT1058')
  assert.equal(classTitle({ room: '6307' }), '6307')
})

test('withKeys gives same-unit same-time classes distinct keys and flags missing places', () => {
  const k = withKeys([
    { unitCode: 'FIT1058', type: 'Applied', day: 'Wednesday', startTime: '13:00', resolved: true },
    { unitCode: 'FIT1058', type: 'Applied', day: 'Wednesday', startTime: '13:00', resolved: false },
    { unitCode: 'FIT1058', type: 'Workshop', day: 'Wednesday', startTime: '13:00' },
  ])
  assert.equal(new Set(k.map((c) => c.key)).size, 3)
  assert.deepEqual(k.map((c) => c.needsPlace), [false, true, false])
})

test('edits win over scanned values, deletes drop, added classes append', () => {
  const scanned = withKeys([
    { unitCode: 'FIT1047', type: 'Applied', day: 'Monday', startTime: '09:00', room: '6304' },
    { unitCode: 'FIT1058', type: 'Applied', day: 'Wednesday', startTime: '13:00', room: '' , resolved: false },
  ])
  const edits = {
    [scanned[0].key]: { deleted: true },
    [scanned[1].key]: { ...placePatch({ id: 'p1', name: '6307', lat: 1, lng: 2, level: 3, building: 'B6' }), startTime: '14:00' },
    'added-1': { unitCode: 'MAT1830', type: 'Applied', day: 'Friday', startTime: '10:00' },
  }
  const out = applyClassEdits(scanned, edits)
  assert.deepEqual(out.map((c) => [c.unitCode, c.startTime, c.room]), [
    ['FIT1058', '14:00', '6307'],
    ['MAT1830', '10:00', undefined],
  ])
  assert.equal(out[0].needsPlace, false)
  assert.equal(out[1].key, 'added-1')
  // a rescan of the same timetable keeps the edit
  assert.equal(applyClassEdits(withKeys(scanned.map(({ key: _key, ...c }) => c)), edits)[0].room, '6307')
})

test('newClassKey never reuses a key', () => {
  assert.equal(newClassKey({}), 'added-1')
  assert.equal(newClassKey({ 'added-2': {} }), 'added-3')
  assert.equal(newClassKey({ 'added-1': {}, 'added-2': {}, x: {} }), 'added-3')
})

test('draftFromUnread keeps the read text and needs a place', () => {
  const d = draftFromUnread({ unitCode: 'FIT1050', text: 'FIT1050 Tutorial 6304' })
  assert.equal(d.text, 'FIT1050 Tutorial 6304')
  assert.equal(d.needsPlace, true)
})

test('buildUpcoming keeps same-unit same-time classes apart, titled with their type', async () => {
  const { buildUpcoming } = await import('./upcoming.js')
  const now = new Date('2026-12-07T08:00:00+08:00')
  const rows = buildUpcoming(withKeys([
    { unitCode: 'FIT1058', type: 'Workshop', day: 'Wed', startTime: '13:00', endTime: '15:00' },
    { unitCode: 'FIT1058', type: 'Applied', day: 'Wednesday', startTime: '13:00', endTime: '15:00', resolved: false },
  ]), [], now)
  assert.equal(new Set(rows.map((r) => r.id)).size, 2)
  assert.deepEqual(rows.map((r) => r.title).sort(), ['FIT1058 · Applied', 'FIT1058 · Workshop'])
  assert.equal(rows.find((r) => r.title.endsWith('Applied')).needsPlace, true)
})

test('renaming a class changes its title, and survives a rescan', () => {
  const scanned = withKeys([{ unitCode: 'FIT1O45', type: 'Lecture', day: 'Monday', startTime: '09:00', room: '6307' }])
  const edits = { [scanned[0].key]: { unitCode: 'FIT1045', type: 'Tutorial' } }
  const out = applyClassEdits(scanned, edits)
  assert.equal(classTitle(out[0]), 'FIT1045 · Tutorial')
  const rescanned = withKeys([{ unitCode: 'FIT1O45', type: 'Lecture', day: 'Monday', startTime: '09:00', room: '6307' }])
  assert.equal(classTitle(applyClassEdits(rescanned, edits)[0]), 'FIT1045 · Tutorial')
})

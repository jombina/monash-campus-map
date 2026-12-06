import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseSaved } from './savedData.js'

const EMPTY = { timetable: [], events: [], classEdits: {}, unread: [] }

test('parseSaved returns the stored lists', () => {
  const data = { timetable: [{ unitCode: 'FIT1045' }], events: [{ eventName: 'Meetup' }], classEdits: { k: { room: '6307' } }, unread: [{ text: 'FIT1050' }] }
  assert.deepEqual(parseSaved(JSON.stringify(data)), data)
})

test('parseSaved tolerates missing or broken storage', () => {
  for (const raw of [null, '', 'not json', '42', '{"timetable":"x","events":[null]}']) {
    assert.deepEqual(parseSaved(raw), EMPTY)
  }
})

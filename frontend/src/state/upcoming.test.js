import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildUpcoming, ahead } from './upcoming.js'

const now = new Date('2026-12-06T10:00:00+08:00')
const ev = (eventName, date, extra = {}) => ({ eventName, date, time: '12:00', venue: 'ALC 6103', ...extra })

test("the user's own past poster is listed last, marked past, never next", () => {
  const rows = buildUpcoming([], [ev('NVIDIA Workshop', '2026-10-08', { added: true }), ev('Club fair', '2026-12-08')], now)
  assert.deepEqual(rows.map((r) => [r.title, !!r.isPast, !!r.isNext]), [['Club fair', false, true], ['NVIDIA Workshop', true, false]])
  assert.deepEqual(ahead(rows).map((r) => r.title), ['Club fair'])
})

test('a past event not added by the user is still dropped', () => {
  assert.deepEqual(buildUpcoming([], [ev('Old talk', '2026-10-08')], now), [])
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { eventLabel } from './eventLabel.js'

test('added poster events get a full label, marked past once over', () => {
  const e = { added: true, eventName: 'NVIDIA Workshop', date: '2026-10-08', time: '12:00', endTime: '16:00', venue: 'Auditorium 2' }
  assert.deepEqual(eventLabel(e, new Date('2026-12-06T10:00:00+08:00')), { title: 'NVIDIA Workshop', detail: '8 Oct · 12:00-16:00 · Auditorium 2', past: true })
  assert.equal(eventLabel({ ...e, added: false }), null)
})

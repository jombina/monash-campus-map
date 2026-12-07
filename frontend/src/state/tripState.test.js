import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reducer } from './tripState.js'

test('closePanel closes the named panel', () => {
  const next = reducer({ panel: 'upcoming', runId: 1 }, { type: 'closePanel', panel: 'upcoming' })
  assert.equal(next.panel, null)
  assert.equal(next.runId, 2)
})

test('closePanel keeps a panel opened since, such as Compare routes', () => {
  const s = { panel: 'route', runId: 3 }
  assert.equal(reducer(s, { type: 'closePanel', panel: 'upcoming' }), s)
})

test('a found route closes the event card so the map can show the route', () => {
  const next = reducer({ eventMini: { eventName: 'AI Study Jam' }, runId: 1 }, { type: 'route', from: {}, to: {}, options: [] })
  assert.equal(next.eventMini, null)
  assert.equal(next.panel, 'route')
})

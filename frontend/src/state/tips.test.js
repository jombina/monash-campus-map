import test from 'node:test'
import assert from 'node:assert/strict'
import { TIPS, runTip } from './tips.js'
import { GUIDES } from './guides.js'

const calls = (id) => {
  const seen = []
  runTip(TIPS.find((t) => t.id === id), { guide: (arg) => seen.push(['guide', arg]) })
  return seen
}

test('seven rows in order', () => {
  assert.deepEqual(TIPS.map((t) => t.title), ['Search a route', 'Tap a class, the way is drawn', 'Snap your timetable', 'Snap where you are', 'Snap an event poster', 'Ask in rojak', 'Change the weather'])
})

test('each row starts the guide of the same id', () => {
  for (const id of ['search', 'classes', 'timetable', 'locate', 'event', 'ask', 'weather']) {
    assert.deepEqual(calls(id), [['guide', id]])
    assert.ok(GUIDES[id].length >= 2)
  }
})

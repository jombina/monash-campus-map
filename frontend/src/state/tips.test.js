import test from 'node:test'
import assert from 'node:assert/strict'
import { TIPS, runTip } from './tips.js'

const calls = (id) => {
  const seen = []
  const handlers = Object.fromEntries(['snap', 'locatePhoto', 'ask', 'weather'].map((k) => [k, (arg) => seen.push(arg === undefined ? [k] : [k, arg])]))
  runTip(TIPS.find((t) => t.id === id), handlers)
  return seen
}

test('five rows in order', () => {
  assert.deepEqual(TIPS.map((t) => t.title), ['Snap your timetable', 'Snap where you are', 'Snap an event poster', 'Ask in rojak', 'Change the weather'])
})

test('each row runs its own action', () => {
  assert.deepEqual(calls('timetable'), [['snap', 'timetable']])
  assert.deepEqual(calls('locate'), [['snap', 'locate']])
  assert.deepEqual(calls('event'), [['snap', 'event']])
  assert.deepEqual(calls('ask'), [['ask']])
  assert.deepEqual(calls('weather'), [['weather']])
})

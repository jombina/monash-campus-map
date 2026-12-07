import test from 'node:test'
import assert from 'node:assert/strict'
import { afterSlowWait, STILL_THINKING_MS } from './slowWait.js'

test('fires once after 8 s, not before', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let fired = 0
  afterSlowWait(() => (fired += 1))
  t.mock.timers.tick(STILL_THINKING_MS - 1)
  assert.equal(fired, 0)
  t.mock.timers.tick(1)
  assert.equal(fired, 1)
  t.mock.timers.tick(60000)
  assert.equal(fired, 1)
})

test('cancel before 8 s stops it', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let fired = 0
  const cancel = afterSlowWait(() => (fired += 1))
  t.mock.timers.tick(5000)
  cancel()
  t.mock.timers.tick(10000)
  assert.equal(fired, 0)
})

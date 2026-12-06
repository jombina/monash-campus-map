import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEMO_TOUR, USER_TOUR, advanceDelay, nextIndex, visibleStep } from './tour.js'

test('User tour: timetable, next class, start the route', () => {
  assert.deepEqual(USER_TOUR.steps.map((s) => s.advanceOn), ['timetableAdded', 'nextClassOpened', 'routeChosen'])
  assert.notEqual(USER_TOUR.seenKey, DEMO_TOUR.seenKey)
  assert.equal(nextIndex(1, 3), 2)
  assert.equal(nextIndex(2, 3), null)
  assert.equal(advanceDelay(USER_TOUR.steps[0], 'timetableAdded'), 0)
})

test('Judge mode has no tour (the help guide replaces it)', () => {
  assert.deepEqual(DEMO_TOUR.steps, [])
})

test('User tour hints wait while another sheet is open', () => {
  const [add, next, start] = USER_TOUR.steps
  assert.equal(visibleStep(add, 'snap'), add)
  assert.equal(visibleStep(next, 'upcoming'), null)
  assert.equal(visibleStep(start, 'route'), start)
  assert.equal(visibleStep(start, 'steps'), null)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { preparedTimetable } from './fallbacks.js'

// Monday 7 Dec 2026, local time.
const monday = (hour) => new Date(2026, 11, 7, hour, 0, 0)
const dayOf = (now, type) => new Date(preparedTimetable(now).items.find((c) => c.unitCode === 'FIT1045' && c.type === type).start).getDate()

test('Monday before 14:00: both Monday classes are today', () => {
  assert.equal(dayOf(monday(10), 'Lecture'), 7)
  assert.equal(dayOf(monday(10), 'Study slot'), 7)
})

test('Monday 15:00: the lecture in progress stays today', () => {
  assert.equal(dayOf(monday(15), 'Lecture'), 7)
  assert.equal(dayOf(monday(15), 'Study slot'), 7)
})

test('Monday 17:00: the ended lecture moves to next week, the study slot (to 18:00) stays today', () => {
  assert.equal(dayOf(monday(17), 'Lecture'), 14)
  assert.equal(dayOf(monday(17), 'Study slot'), 7)
})

test('Monday 19:00: both Monday classes are next week', () => {
  assert.equal(dayOf(monday(19), 'Lecture'), 14)
  assert.equal(dayOf(monday(19), 'Study slot'), 14)
})

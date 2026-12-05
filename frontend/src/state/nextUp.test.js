import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nextUpLines } from './nextUp.js'

// Local-time dates: "today" is judged on the phone's own calendar.
const now = new Date(2026, 11, 5, 9, 0)
const cls = (start) => ({ kind: 'class', title: 'FIT1045', start })
const rain = { mode: 'Rain', line: 'Raining now' }

test('a class a few hours away today gets a leave line', () => {
  assert.match(nextUpLines(cls(new Date(2026, 11, 5, 11, 0)), 5, null, now).when, /^Leave /)
  assert.match(nextUpLines(cls(new Date(2026, 11, 5, 11, 0)), 5, rain, now).when, /^Leave now/)
})

test('a class days away never says leave, even in rain', () => {
  const lines = nextUpLines(cls(new Date(2026, 11, 7, 9, 0)), 5, rain, now)
  assert.match(lines.when, /^Starts Monday /)
  assert.equal(lines.urgent, false)
})

test('a class later today, beyond the window, shows its start time', () => {
  assert.match(nextUpLines(cls(new Date(2026, 11, 5, 17, 0)), 5, rain, now).when, /^Starts \d/)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildSteps } from './routeSteps.js'

const legs = JSON.parse(readFileSync(new URL('./liveLegs.fixture.json', import.meta.url), 'utf8'))
const R3327 = { id: '1000772069', name: 'Room 3327', sub: 'B3 · Level 3', building: 'B3', lat: 3.064232, lng: 101.601141, level: 3 }
const R6304 = { id: '1000776137', name: 'Room 6304', sub: 'B6A · Level 3', building: 'B6A', lat: 3.063775, lng: 101.600251, level: 3 }

const walks = (from, to, key) => buildSteps({ segments: legs[key] }, from, to).steps.filter((s) => s.points.length > 1).map((s) => s.chip)

test('a live path walked either way splits into the same legs', () => {
  const there = walks(R3327, R6304, '3327-6304')
  const back = walks(R6304, R3327, '6304-3327')
  // The B3 end differs only in wording: leave + walk one way, a single
  // approach to the door the other.
  assert.deepEqual(there.slice(2).reverse(), back.slice(0, -1))
})

test('the Level 3 bridge is named both ways', () => {
  for (const [f, t, k] of [[R3327, R6304, '3327-6304'], [R6304, R3327, '6304-3327']]) {
    assert.ok(buildSteps({ segments: legs[k] }, f, t).steps.some((s) => /Cross the Level 3 bridge/.test(s.title)))
  }
})

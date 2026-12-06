import { test } from 'node:test'
import assert from 'node:assert/strict'
import { snapLabel, snapStart } from './snapStart.js'
import { routableOrigin } from './routableOrigin.js'

const AUD2 = '1000776049'
const aud2Pos = { lat: 3.06417, lng: 101.59996, level: 1, description: 'At Auditorium 2' }

test('A07: "At Auditorium 2" reads as "Outside Auditorium 2"', () => {
  assert.equal(snapLabel(aud2Pos), 'Outside Auditorium 2')
  assert.equal(snapLabel({ description: 'Library Entrance, Level 3' }), 'Outside Library Entrance, Level 3')
  assert.equal(snapLabel({}), null)
})

test('A07: a placed photo routes from its nearest mapped place, named for the user', () => {
  const from = routableOrigin(snapStart(aud2Pos), () => null)
  assert.equal(from.id, AUD2)
  assert.equal(from.name, 'Outside Auditorium 2')
})

test('only real rooms keep the word "room"', () => {
  assert.equal(snapLabel({ description: 'Outside room Auditorium 2' }), 'Outside Auditorium 2')
  assert.equal(snapLabel({ description: 'Outside room 6307' }), 'Outside room 6307')
  assert.equal(snapLabel({ description: 'Near room M6109' }), 'Outside room M6109')
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { routedEvent } from './posterEvents.js'

const aud2 = { venue: 'Auditorium 2', lat: 3.064172, lng: 101.599959 }
const alc = { venue: 'ALC 6103', lat: 3.06393675, lng: 101.60010926 }

test('skips the session where you already stand', () => {
  assert.equal(routedEvent([aud2, alc], aud2), alc)
})

test('first session when the start is unknown or nothing else is placed', () => {
  assert.equal(routedEvent([aud2, alc], null), aud2)
  assert.equal(routedEvent([aud2], aud2), aud2)
  assert.equal(routedEvent([], aud2), null)
})

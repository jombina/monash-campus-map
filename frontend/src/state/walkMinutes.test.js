import test from 'node:test'
import assert from 'node:assert/strict'
import { coveredWalkMinutes } from './leaveBy.js'
import { staleEntrance } from './libraryEntrance.js'
import { LIBRARY_L1, LIBRARY_L3 } from '../data/places.js'

test('walk minutes match the route card', () => {
  assert.equal(coveredWalkMinutes({ minutes: 5, totalMetres: 202.1 }), 5)
})

const asked = { ...LIBRARY_L3, name: 'FIT1045' }

test('a route is stale once the weather picks the other Library entrance', () => {
  assert.equal(staleEntrance({ to: asked }, { to: LIBRARY_L1 }, 'Hot'), true)
  assert.equal(staleEntrance({ to: asked }, { to: asked }, 'Clear'), true)
  assert.equal(staleEntrance({ to: asked }, { to: asked }, 'Rain'), false)
  assert.equal(staleEntrance({ to: asked }, { to: LIBRARY_L1 }, 'Clear'), false)
})

test('an explicitly chosen Library entrance is kept', () => {
  assert.equal(staleEntrance({ to: LIBRARY_L1 }, { to: LIBRARY_L1 }, 'Hot'), false)
})

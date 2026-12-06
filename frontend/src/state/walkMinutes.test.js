import test from 'node:test'
import assert from 'node:assert/strict'
import { coveredWalkMinutes } from './leaveBy.js'

test('walk minutes match the route card', () => {
  assert.equal(coveredWalkMinutes({ minutes: 5, totalMetres: 202.1 }), 5)
})

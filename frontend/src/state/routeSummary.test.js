import { test } from 'node:test'
import assert from 'node:assert/strict'
import { routeSummary } from './routeSummary.js'

const walk = { icon: 'directions_walk' }
const lift = { icon: 'elevator' }
const stairs = { icon: 'stairs' }

test('minutes, metres and one floor change', () => {
  assert.equal(routeSummary({ minutes: 5, totalMetres: 202 }, [walk, lift, walk]), '5 min · 202 m · 1 floor change')
})

test('plural floor changes from lifts and stairs', () => {
  assert.equal(routeSummary({ minutes: 7.4, totalMetres: 310.6 }, [lift, walk, stairs]), '7 min · 311 m · 2 floor changes')
})

test('no floor change leaves it out', () => {
  assert.equal(routeSummary({ minutes: 2, totalMetres: 90 }, [walk]), '2 min · 90 m')
})

test('minutes never below 1; missing data is safe', () => {
  assert.equal(routeSummary({ minutes: 0.2, totalMetres: 10 }, undefined), '1 min · 10 m')
  assert.equal(routeSummary(null, null), '1 min · 0 m')
})

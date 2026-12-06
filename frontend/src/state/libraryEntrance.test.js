import test from 'node:test'
import assert from 'node:assert/strict'
import { entranceFor, optionEnds, chosenEnds } from './libraryEntrance.js'
import { LIBRARY_L1, LIBRARY_L3, places } from '../data/places.js'

const AUD2 = places.find((p) => p.id === '1000776049')

test('Fastest walks to the Library Level 1 entrance, Covered to Level 3', () => {
  for (const lib of [LIBRARY_L1, LIBRARY_L3]) {
    assert.equal(entranceFor(lib, 'fastest').id, LIBRARY_L1.id)
    assert.equal(entranceFor(lib, 'covered').id, LIBRARY_L3.id)
  }
  assert.equal(entranceFor(AUD2, 'fastest'), AUD2)
  const fixed = { ...LIBRARY_L3, fixedEntrance: true }
  assert.equal(entranceFor(fixed, 'fastest'), fixed)
})

test('Aud 2 -> Library: each option has its own Library end', () => {
  const ends = optionEnds(AUD2, LIBRARY_L3)
  assert.equal(ends.fastest.to.id, LIBRARY_L1.id)
  assert.equal(ends.covered.to.id, LIBRARY_L3.id)
  assert.equal(ends.fastest.from, AUD2)
})

test('the ends on screen follow the chosen option', () => {
  const ends = optionEnds(AUD2, LIBRARY_L3)
  const state = { from: AUD2, to: LIBRARY_L3, ends, options: { fastest: {}, covered: {} } }
  assert.equal(chosenEnds({ ...state, chosen: 'fastest' }).to.id, LIBRARY_L1.id)
  assert.equal(chosenEnds({ ...state, chosen: null }).to.id, LIBRARY_L1.id)
  assert.equal(chosenEnds({ ...state, chosen: 'covered' }).to.id, LIBRARY_L3.id)
  assert.equal(chosenEnds({ ...state, options: null }).to, LIBRARY_L3)
})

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

test('Aud 2 -> Library is the same trip in every weather; only the pick changes', async () => {
  const { optionEnds, nextUpPlace } = await import('./libraryEntrance.js')
  const { sampleRouteFor } = await import('../data/sampleRoutes.js')
  const { recommendedRoute } = await import('./recommend.js')
  const { places, LIBRARY_L3 } = await import('../data/places.js')
  const aud2 = places.find((p) => p.id === '1000776049')
  for (const w of ['Clear', 'Rain', 'Hot', 'Haze']) {
    const ends = optionEnds(aud2, LIBRARY_L3)
    const fastest = sampleRouteFor(ends.fastest.from.id, ends.fastest.to.id).fastest
    const covered = sampleRouteFor(ends.covered.from.id, ends.covered.to.id).covered
    assert.equal(nextUpPlace('Library', w), 'Library')
    assert.equal(Math.round(fastest.openMetres), 5)
    assert.equal(Math.round(covered.openMetres), 0)
    assert.match(covered.via.name, /Level 3 bridge/)
    assert.equal(recommendedRoute({ fastest, covered }, w), w === 'Clear' ? 'fastest' : 'covered')
  }
})

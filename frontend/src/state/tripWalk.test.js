import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LIBRARY_L1, LIBRARY_L3, CANTEEN, nearestPlace } from '../data/places.js'
import { optionMinutes, onScreenWalkMinutes, originId } from './tripWalk.js'
import { fetchCoveredMinutes, walkKey } from './actions/leaveByActions.js'

const AUD2 = '1000776049'
const libClass = { kind: 'class', raw: { room: 'Library' } }

test('optionMinutes rounds like Route compare (5.4 min -> 5, not the metres estimate)', () => {
  assert.equal(optionMinutes({ minutes: 5.4, totalMetres: 180 }), 5)
  assert.equal(optionMinutes({ minutes: 0.2 }), 1)
  assert.equal(optionMinutes({ totalMetres: 649 }), 10)
})

test('A01: the trip on screen to the class sets the card minutes', () => {
  const options = { fastest: { minutes: 2 }, covered: { minutes: 5.2 } }
  assert.equal(onScreenWalkMinutes(LIBRARY_L3.id, { options, to: LIBRARY_L1 }), 5)
  assert.equal(onScreenWalkMinutes(CANTEEN.id, { options, to: LIBRARY_L3 }), null)
  assert.equal(onScreenWalkMinutes(LIBRARY_L3.id, { options: null, to: LIBRARY_L3 }), null)
})

test('A01: origin is trip From, then snap, then Canteen', () => {
  assert.equal(originId({ from: { id: AUD2 }, snapPosition: { id: CANTEEN.id } }), AUD2)
  assert.equal(originId({ snapPosition: { lat: 3.06417, lng: 101.59996 } }), nearestPlace(3.06417, 101.59996).id)
  assert.notEqual(nearestPlace(3.06417, 101.59996).id, CANTEEN.id)
  assert.equal(originId({}), CANTEEN.id)
})

test('A01: leave-by cache is keyed on origin and weather entrance, not destination only', async () => {
  const calls = []
  const fake = async (from, to) => {
    calls.push(`${from}>${to}`)
    return { covered: { minutes: from === AUD2 ? 5 : 3 } }
  }
  assert.equal(await fetchCoveredMinutes(libClass, CANTEEN.id, 'Rain', fake), 3)
  assert.equal(await fetchCoveredMinutes(libClass, AUD2, 'Rain', fake), 5)
  assert.equal(await fetchCoveredMinutes(libClass, AUD2, 'Rain', fake), 5)
  await fetchCoveredMinutes(libClass, AUD2, 'Clear', fake)
  assert.deepEqual(calls, [`${CANTEEN.id}>${LIBRARY_L3.id}`, `${AUD2}>${LIBRARY_L3.id}`, `${AUD2}>${LIBRARY_L1.id}`])
  assert.notEqual(walkKey(AUD2, LIBRARY_L3.id, 'Rain'), walkKey(AUD2, LIBRARY_L3.id, 'Clear'))
})

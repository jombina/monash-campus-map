import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEMO_PLACES, LIBRARY_L1, CANTEEN } from './places.js'
import { libraryEntrance } from '../state/libraryEntrance.js'
import { buildSteps } from '../state/routeSteps.js'
import { answerLine } from '../state/answerLine.js'
import { sampleRouteFor, SAMPLE_PAIRS } from './sampleRoutes.js'

// Demo mode must answer every offline pair in every weather with no
// network: the bundle covers the seven places in all directions, the
// Library switches its entrance by weather, and every option turns into
// steps and an answer line offline.

const WEATHERS = ['Clear', 'Hot', 'Rain', 'Haze']
const ENDS = [...DEMO_PLACES, LIBRARY_L1]

const offlineFetch = () => {
  throw new Error('no network call allowed: fetch is disabled in this test')
}

test('the seven offline places are exactly the recorded set', () => {
  assert.deepEqual(
    DEMO_PLACES.map((p) => p.name),
    ['Auditorium 2', 'Library', 'Room 6307', 'Room 6304', 'Mind Link', 'Lecture Theatre 4108', 'Canteen'],
  )
  assert.equal(CANTEEN.id, '1000776043')
  assert.equal(CANTEEN.name, 'Canteen')
  assert.equal(CANTEEN.sub, 'B6A · Level 1')
})

test('every ordered pair of the seven places has a bundled route', () => {
  for (const a of DEMO_PLACES) for (const b of DEMO_PLACES) {
    if (a === b) continue
    assert.ok(SAMPLE_PAIRS.some(([f, t]) => f === a.id && t === b.id), `${a.name} -> ${b.name} is bundled`)
  }
  // 54 pairs among the seven places, plus Aud 2 -> ALC 6103 for the sample poster.
  assert.equal(SAMPLE_PAIRS.length, 55)
})

test('the Library entrance follows the weather', () => {
  assert.equal(libraryEntrance('Clear').id, LIBRARY_L1.id)
  for (const w of ['Hot', 'Rain', 'Haze']) assert.equal(libraryEntrance(w).name, 'Library')
})

test('every pair resolves offline in every weather: route, steps, answer', () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = offlineFetch
  try {
    for (const from of ENDS) {
      for (const to of ENDS) {
        for (const w of WEATHERS) {
          const toPlace = to.id === LIBRARY_L1.id && w !== 'Clear' ? null : to
          if (!toPlace) continue // L1 as the picked place only routes in Clear
          const res = sampleRouteFor(from.id, to.id)
          if (!res) continue // Library L1 <-> L3 is the same place: no route
          assert.ok(res.fastest?.segments?.length > 0, `${from.id} -> ${to.id} (${w}) has a fastest option`)
          assert.ok(res.covered, `${from.id} -> ${to.id} (${w}) has a covered option`)
          const options = { fastest: res.fastest, covered: res.covered ?? res.fastest }
          const steps = buildSteps(options.fastest, from, to)
          assert.ok(steps.steps.length > 0 && steps.path.length > 1, `${from.id} -> ${to.id} (${w}) builds steps`)
          assert.ok(typeof answerLine(w, options) === 'object', `${from.id} -> ${to.id} (${w}) answers`)
        }
      }
    }
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('a pair with no covered way uses the fastest for both cards', () => {
  // aud2 -> canteen was recorded with covered: null.
  const r = sampleRouteFor('1000776049', '1000776043')
  assert.ok(r)
  assert.deepEqual(r.covered, r.fastest)
})

test('bundled routes are clones: callers cannot mutate the bundle', () => {
  const a = sampleRouteFor('1000776049', '1000774330')
  a.fastest.segments = []
  const b = sampleRouteFor('1000776049', '1000774330')
  assert.ok(b.fastest.segments.length > 0)
})

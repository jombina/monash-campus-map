import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildSteps } from './routeSteps.js'
import { joinPath, splitLegs } from './pathLegs.js'
import { placeName, placeSub } from '../ui/format/placeName.js'
import { DEMO_PLACES } from '../data/places.js'
import { sampleRouteFor } from '../data/sampleRoutes.js'

const byId = (id) => DEMO_PLACES.find((p) => p.id === id)
const route = (from, to) => sampleRouteFor(from.id, to.id)

// The saved 6307 -> Library route: 142 m in 34 tiny indoor segments.
const r6307 = JSON.parse(readFileSync('src/data/sampleRoutes/6307-library.json', 'utf8'))
const from6307 = byId('1000776134')
const toLibrary = byId('1000774330')

const walkMetres = (steps) =>
  steps
    .filter((s) => /metres|Leave|Turn|Cross/.test(`${s.title}`) || /^\d+ m$/.test(String(s.chip ?? '')))
    .reduce((t, s) => t + (parseInt(String(s.chip ?? ''), 10) || 0), 0)

test('6307 -> Library: corridor walk, a turn, the B9 stretch, and arrival', () => {
  const { steps } = buildSteps(r6307.fastest, from6307, toLibrary)
  const titles = steps.map((s) => s.title)

  // In order: leave the room, cross into B9, walk its Level 3 corridor,
  // arrive at the Library.
  assert.match(titles[0], /^Leave Room 6307 and turn (left|right)/)
  assert.ok(
    titles.some((t) => /Walk \d+ m (along the|through the link into the) B(6A|9) Level 3/.test(t)),
    'a Level 3 corridor walk: ' + titles.join(' | '),
  )
  assert.ok(titles.some((t) => /B9/.test(t)), 'a stretch in B9')
  assert.match(titles.at(-1), /^Arrive at Library/)

  // Steps carry their own geometry so the map dots sit on the real path.
  for (const s of steps) assert.ok(Array.isArray(s.points), 'every step has geometry')
  assert.ok(steps.some((s) => s.points.length > 1), 'walking steps carry their leg line')
})

test('6307 -> Library: every metre belongs to a step, about 142 m total', () => {
  const { steps } = buildSteps(r6307.fastest, from6307, toLibrary)
  const sum = walkMetres(steps)
  assert.ok(sum >= 135 && sum <= 150, `walk metres ${sum} within 5% of 142`)
})

test('a route over 5 m is never only Leave + Arrive', () => {
  for (const from of DEMO_PLACES) {
    for (const to of DEMO_PLACES) {
      if (from === to) continue
      const res = route(from, to)
      if (!res) continue
      for (const option of [res.fastest, res.covered]) {
        if (!option?.segments?.length) continue
        const { steps } = buildSteps(option, from, to)
        const walking = steps.filter((s) => s.points.length > 1)
        if ((option.totalMetres ?? 0) > 5) assert.ok(walking.length >= 1, `${from.name} -> ${to.name} has a real walk step`)
        assert.ok(steps.length >= 2, `${from.name} -> ${to.name} has leave + arrive`)
      }
    }
  }
})

test('Aud 2 -> Library covered: a Level 3 bridge crossing into B7', () => {
  const res = sampleRouteFor('1000776049', '1000774330')
  const { steps } = buildSteps(res.covered, byId('1000776049'), toLibrary)
  const bridge = steps.find((s) => /Cross the Level 3 bridge/.test(s.title))
  assert.ok(bridge, 'a bridge step')
  assert.ok(steps.some((s) => /B7/.test(s.title)), 'enters B7')
  assert.ok(bridge.covered, 'the bridge step is covered')
})

test('a straight path gives no turn instructions', () => {
  const straight = {
    segments: [
      { coords: [[101.6003, 3.0638], [101.6003, 3.0639], [101.6003, 3.0640], [101.6003, 3.0641]], metres: 35, seconds: 45, floor: 3, indoor: true },
    ],
    totalMetres: 35,
    minutes: 1,
    floors: [3],
  }
  const { steps } = buildSteps(straight, from6307, toLibrary)
  assert.ok(steps.some((s) => /^Leave/.test(s.title)))
  assert.ok(!steps.some((s) => /Turn (left|right)/.test(s.title)), 'no turns on a straight path')
})

test('a 3 m zigzag gives no turn instructions', () => {
  const zigzag = {
    segments: [
      { coords: [[101.6003, 3.06380], [101.60031, 3.06382], [101.6003, 3.06384], [101.60031, 3.06386], [101.6003, 3.06388]], metres: 9, seconds: 12, floor: 3, indoor: true },
    ],
    totalMetres: 9,
    minutes: 1,
    floors: [3],
  }
  const { steps } = buildSteps(zigzag, from6307, toLibrary)
  assert.ok(!steps.some((s) => /Turn (left|right)/.test(s.title)), 'sub-4 m kinks are not turns')
})

test('place names are tidied for display', () => {
  assert.equal(placeName('6A · L4 · MA_Tutorial_6423'), 'Tutorial 6423 · Level 4')
  assert.equal(placeName('MA_Active Learning Classroom'), 'Active Learning Classroom')
  assert.equal(placeSub('6A · L4 · MA_Tutorial_6423'), 'Tutorial 6423 · Level 4')
  assert.equal(placeSub('B6A · Level 3'), 'B6A · Level 3')
  assert.equal(placeName('Room 6307'), 'Room 6307')
  assert.equal(placeName('Library'), 'Library')
})

test('arrival side reads from the last direction', () => {
  const { steps } = buildSteps(r6307.fastest, from6307, toLibrary)
  assert.ok(steps.some((s) => /entrance is on your (left|right)/.test(s.title)), 'an entrance-side step')
})

test('a floor change becomes a lift step', () => {
  const res = sampleRouteFor('1000776137', '1000776533') // 6304 -> Mind Link (L3 -> L4)
  const { steps } = buildSteps(res.fastest, byId('1000776137'), byId('1000776533'))
  assert.ok(steps.some((s) => /^Take the lift to Level 4/.test(s.title)), 'a lift step')
})

// legs: consecutive legs share their joint, and the legs' metres tile the
// path's own length (kinks dropped for direction reading are kept in metres)
test('legs cover the whole path without gaps', () => {
  const path = joinPath(r6307.fastest.segments)
  const legs = splitLegs(path)
  const pathM = path.reduce((t, p, i) => (i ? t + Math.hypot((p.lng - path[i - 1].lng) * 111320, (p.lat - path[i - 1].lat) * 111320) : 0), 0)
  const legM = legs.reduce((t, l) => t + l.metres, 0)
  assert.ok(Math.abs(legM - pathM) < 1, `leg metres ${legM.toFixed(1)} tile the path ${pathM.toFixed(1)}`)
})

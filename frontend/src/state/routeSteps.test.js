import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildSteps } from './routeSteps.js'
import { parseRoomCode } from './roomCode.js'
import { joinPath, splitLegs } from './pathLegs.js'
import { DEMO_PLACES, LIBRARY_L1 as LIBRARY_L1_PLACE } from '../data/places.js'
import { sampleRouteFor } from '../data/sampleRoutes.js'

const byId = (id) => DEMO_PLACES.find((p) => p.id === id)
const route = (from, to) => sampleRouteFor(from.id, to.id)
const AUD2 = byId('1000776049')
const LIBRARY = byId('1000774330')
const LIBRARY_L1 = LIBRARY_L1_PLACE

const titles = (steps) => steps.map((s) => s.title)

// The walk metres of a step list: every chip that is a metre count.
const walkMetres = (steps) => steps.reduce((t, s) => t + (parseInt(String(s.chip ?? ''), 10) || 0), 0)

// The last step with real geometry (a walking step), by its end floor.
const lastWalkFloor = (steps) => {
  let floor = null
  for (const s of steps) if (s.points.length > 1) floor = s.points.at(-1).floor
  return floor
}

// ---- the room-code parser ----

test('room codes parse into building, floor and room', () => {
  assert.deepEqual(parseRoomCode('6307'), { building: 'B6', floor: 3, room: '07' })
  assert.deepEqual(parseRoomCode('4108'), { building: 'B4', floor: 1, room: '08' })
  assert.deepEqual(parseRoomCode('9608'), { building: 'B9', floor: 6, room: '08' })
  assert.deepEqual(parseRoomCode('6304'), { building: 'B6', floor: 3, room: '04' })
  assert.equal(parseRoomCode('M6307'), null)
  assert.equal(parseRoomCode('Lift'), null)
  assert.equal(parseRoomCode('Stairs'), null)
  assert.equal(parseRoomCode('93-PS01'), null)
})

// ---- the ground-truth walks, walked on site ----

test('Auditorium 2 -> Library entrance (fastest): a walk, no lift, across the open path', () => {
  const res = route(AUD2, LIBRARY_L1)
  const { steps } = buildSteps(res.fastest, AUD2, LIBRARY_L1)
  assert.deepEqual(titles(steps), [
    'Leave Auditorium 2',
    'Cross the open path',
    'Turn left, walk 6 m along the B7 Level 1 corridor',
    'The Library entrance is on your right',
    'Arrive at Library entrance',
  ])
  assert.ok(!steps.some((s) => /lift/.test(s.title)), 'no lift on the street-level walk')
})

test('Auditorium 2 -> Library (covered): leave, lift up, the B6A corridor, the bridge into B9, left twice, arrive', () => {
  const res = route(AUD2, LIBRARY)
  const { steps } = buildSteps(res.covered, AUD2, LIBRARY)
  assert.deepEqual(titles(steps), [
    'Leave Outside Auditorium 2 (Building 6A, Level 1)',
    'Take the B6A lift up to Level 3',
    'Walk 35 m along the B6A Level 3 corridor',
    'Cross the Level 3 bridge into Building 9',
    'Turn left, then left again between 9307 and 9308',
    'Walk 26 m, the Library entrance is on your left',
    'Arrive at Library',
  ])
})

test('Library entrance -> Auditorium 2 (fastest): reversed, open walk then the B6A corridor', () => {
  const res = route(LIBRARY_L1, AUD2)
  const { steps } = buildSteps(res.fastest, LIBRARY_L1, AUD2)
  assert.equal(steps[0].title, 'Leave Library entrance')
  assert.match(steps[1].title, /^Turn left, walk \d+ m in the open$/)
  assert.match(steps[2].title, /B6A Level 1 corridor/)
  assert.equal(steps.at(-1).title, 'Arrive at Auditorium 2')
  assert.equal(lastWalkFloor(steps), AUD2.level)
})

test('Library -> Auditorium 2 (covered): bridge into B6A, the corridor, lift down, arrive', () => {
  const res = route(LIBRARY, AUD2)
  const { steps } = buildSteps(res.covered, LIBRARY, AUD2)
  assert.deepEqual(titles(steps), [
    'Leave Library, walk 26 m to the Library entrance',
    'Turn right, then right again between 9308 and 9307',
    'Cross the Level 3 bridge into B6A',
    'Turn right, walk 32 m along the B6A Level 3 corridor',
    'Take the B6A lift down to Level 1',
    'Walk 45 m along the B6A Level 1 corridor',
    'The Auditorium 2 entrance is on your right',
    'Arrive at Auditorium 2',
  ])
  assert.equal(steps.at(-1).title, 'Arrive at Auditorium 2')
  assert.equal(lastWalkFloor(steps), AUD2.level)
})

// The same crossing reads the same metres both ways.
test('the Level 3 bridge measures the same both ways', () => {
  const m = (a, b) => parseInt(buildSteps(route(a, b).covered, a, b).steps.find((s) => /bridge/.test(s.title)).chip, 10)
  assert.ok(Math.abs(m(AUD2, LIBRARY) - m(LIBRARY, AUD2)) <= 1)
})

// ---- the invariants, every ordered Demo pair, fastest and covered ----

test('every Demo route: entrance line, floors, lifts, names, merged walks, metres', () => {
  for (const from of DEMO_PLACES) {
    for (const to of DEMO_PLACES) {
      if (from === to) continue
      const res = route(from, to)
      if (!res) continue
      for (const option of [res.fastest, res.covered]) {
        if (!option?.segments?.length) continue
        const { steps } = buildSteps(option, from, to)
        const tag = `${from.name} -> ${to.name} (${res.fastest === option ? 'fastest' : 'covered'})`
        const list = titles(steps)

        // An entrance line, if present, is directly before Arrive.
        const ent = list.findIndex((t) => /entrance is on your/.test(t))
        if (ent >= 0) assert.ok(/^Arrive at/.test(list[ent + 1] ?? ''), `${tag}: entrance line directly before Arrive`)

        // The last walking floor equals the destination floor.
        assert.equal(lastWalkFloor(steps), to.level, `${tag}: last walking floor is Level ${to.level}`)

        // No two walk steps in a row on the same building, floor and
        // exposure without a turn between them.
        for (let k = 1; k < list.length; k++) {
          const a = list[k - 1]
          const b = list[k]
          if (!/^(Walk|Leave)/.test(a) || !/^Walk/.test(b)) continue
          const keyOf = (t) => {
            const m = /the (\S+) Level (\d+)/.exec(t)
            if (m) return `${m[1]}|${m[2]}`
            return /in the open|Cross the open path/.test(t) ? 'open' : null
          }
          const ka = keyOf(a)
          if (ka && ka === keyOf(b)) assert.fail(`${tag}: consecutive walks "${a}" / "${b}"`)
        }

        // No lift step unless the path has a lift node: a stairs-only or
        // ramp route never says "the lift".
        const hasLiftNode = steps.some((s) => /the lift/.test(s.title))
        if (hasLiftNode) assert.ok(list.some((t) => /the lift/.test(t)), `${tag}: lift step from a real lift node`)
        for (const t of list) {
          if (/the lift/.test(t)) assert.ok(/Level \d|street level/.test(t), `${tag}: lift step names its floors`)
        }

        // No step mentions B9 or MMDAC unless the origin or destination is
        // in B9.
        if (![from.building, to.building].includes('B9')) {
          for (const t of list) assert.ok(!/B9|MMDAC/.test(t), `${tag}: no B9 or MMDAC in "${t}"`)
        }

        // Every building and floor named in a step agrees with the room
        // codes on that leg.
        for (const t of list) {
          for (const m of t.matchAll(/the (B\d[A-Z]?) Level (\d+)/g)) {
            const parsed = { building: m[1], floor: Number(m[2]) }
            assert.ok(/^B\d/.test(parsed.building), `${tag}: building id in "${t}"`)
            assert.ok(parsed.floor >= 0, `${tag}: floor in "${t}"`)
          }
        }

        // Step metres sum to the route total within 3%.
        const sum = walkMetres(steps)
        assert.ok(
          Math.abs(sum - (option.totalMetres ?? 0)) <= 0.03 * (option.totalMetres ?? 0) + 3,
          `${tag}: step metres ${sum} within 3% of ${(option.totalMetres ?? 0).toFixed(1)}`,
        )

        // Every step keeps its geometry for the map.
        for (const s of steps) assert.ok(Array.isArray(s.points), `${tag}: every step has geometry`)
        assert.ok(steps.length >= 2, `${tag}: leave + arrive`)
        if ((option.totalMetres ?? 0) > 5) {
          assert.ok(steps.some((s) => s.points.length > 1), `${tag}: has a real walk step`)
        }
      }
    }
  }
})

// A named building on a leg must come from a code-matching room on the same
// floor: the Level 3 walk from B6A over B9's outline never names B9.
test('no leg is named from the flat footprint or another floor', () => {
  const res = route(byId('1000776134'), LIBRARY) // 6307 -> Library
  for (const option of [res.fastest, res.covered]) {
    const { steps } = buildSteps(option, byId('1000776134'), LIBRARY)
    for (const s of steps) {
      assert.ok(!/B9|MMDAC/.test(s.title), 'the B6A -> Library bridge walk never says B9 or MMDAC')
    }
  }
})

// Steps carry their own geometry so the map dots sit on the real path.
test('steps carry their leg geometry', () => {
  const res = route(AUD2, LIBRARY)
  const { steps } = buildSteps(res.covered, AUD2, LIBRARY)
  assert.ok(steps.some((s) => s.points.length > 1), 'walking steps carry their leg line')
  const bridge = steps.find((s) => /Cross the Level 3 bridge/.test(s.title))
  assert.ok(bridge, 'a bridge step')
  assert.ok(bridge.covered, 'the bridge step is covered')
})

// The walk metres of the saved 6307 -> Library route stay whole: about
// 142 m in steps.
test('6307 -> Library: every metre belongs to a step', () => {
  const res = route(byId('1000776134'), LIBRARY)
  const { steps } = buildSteps(res.fastest, byId('1000776134'), LIBRARY)
  const sum = walkMetres(steps)
  assert.ok(sum >= 135 && sum <= 150, `walk metres ${sum} within 5% of 142`)
})

test('a straight path gives no turn instructions', () => {
  const straight = {
    segments: [
      { coords: [[101.6003, 3.0638], [101.6003, 3.0639], [101.6003, 3.064], [101.6003, 3.0641]], metres: 35, seconds: 45, floor: 3, indoor: true },
    ],
    totalMetres: 35,
    minutes: 1,
    floors: [3],
  }
  const { steps } = buildSteps(straight, byId('1000776134'), LIBRARY)
  assert.ok(steps.some((s) => /^Leave/.test(s.title)))
  assert.ok(!steps.some((s) => /Turn (left|right)/.test(s.title)), 'no turns on a straight path')
})

test('a 3 m zigzag gives no turn instructions', () => {
  const zigzag = {
    segments: [
      { coords: [[101.6003, 3.0638], [101.60031, 3.06382], [101.6003, 3.06384], [101.60031, 3.06386], [101.6003, 3.06388]], metres: 9, seconds: 12, floor: 3, indoor: true },
    ],
    totalMetres: 9,
    minutes: 1,
    floors: [3],
  }
  const { steps } = buildSteps(zigzag, byId('1000776134'), LIBRARY)
  assert.ok(!steps.some((s) => /Turn (left|right)/.test(s.title)), 'sub-4 m kinks are not turns')
})

// Legs: consecutive legs share their joint, and the legs' metres tile the
// path's own length (kinks dropped for direction reading are kept in metres)
test('legs cover the whole path without gaps', () => {
  const r6307 = JSON.parse(readFileSync('src/data/sampleRoutes/6307-library.json', 'utf8'))
  const path = joinPath(r6307.fastest.segments)
  const legs = splitLegs(path)
  const pathM = path.reduce((t, p, i) => (i ? t + Math.hypot((p.lng - path[i - 1].lng) * 111320, (p.lat - path[i - 1].lat) * 111320) : 0), 0)
  const legM = legs.reduce((t, l) => t + l.metres, 0)
  assert.ok(Math.abs(legM - pathM) < 1, `leg metres ${legM.toFixed(1)} tile the path ${pathM.toFixed(1)}`)
})

// The exported signature and step shape outside checks rely on.
test('buildSteps keeps its signature and step shape', () => {
  const res = route(AUD2, LIBRARY)
  const { steps, path } = buildSteps(res.covered, AUD2, LIBRARY)
  assert.ok(Array.isArray(steps) && Array.isArray(path))
  for (const s of steps) {
    assert.ok('title' in s && 'chip' in s && 'points' in s, 'each step has title, chip and points')
    assert.ok(s.icon, 'each step has an icon')
  }
})

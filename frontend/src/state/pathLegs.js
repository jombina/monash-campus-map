// Pure: one ordered walk path and the legs it splits into for turn-by-turn
// steps. A leg is a stretch of the path that keeps the same building, floor
// and exposure (indoor/covered/open); a bend of more than TURN_DEG starts a
// new leg so turns can be worded as "Turn left, walk 12 m". Kinks shorter
// than KINK_M metres are smoothed away first; legs under MERGE_M metres are
// folded into the next one. Naming and vertical movement read only room
// polygons, never the flat building footprints: a footprint has no floor, so
// it cannot say what a Level 3 leg passes through.

import campusRooms from '../data/campusRooms.json' with { type: 'json' }
import { codeMatches, parseNamingCode } from './roomCode.js'

const M_PER_DEG = 111320
const COS_LAT = Math.cos((3.064 * Math.PI) / 180)
const TURN_DEG = 45
const KINK_M = 4
const MERGE_M = 5

const dx = (a, b) => (b.lng - a.lng) * M_PER_DEG * COS_LAT
const dy = (a, b) => (b.lat - a.lat) * M_PER_DEG
export const metresBetween = (a, b) => Math.hypot(dx(a, b), dy(a, b))

const inRing = (lng, lat, ring) => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

export function floorOf(f) {
  const n = parseInt(String(f ?? 1), 10)
  return Number.isFinite(n) ? n : 1
}

// Room polygons grouped by floor. Stairs and lift shafts count: the walk
// passes through them. Void polygons (VD codes) mark the atrium drops where
// the router changes floor without a mover polygon.
const ROOMS_BY_FLOOR = new Map()
for (const f of campusRooms.features ?? []) {
  const p = f.properties ?? {}
  if (!p.building) continue
  const fl = floorOf(p.floor)
  if (!ROOMS_BY_FLOOR.has(fl)) ROOMS_BY_FLOOR.set(fl, [])
  ROOMS_BY_FLOOR.get(fl).push({ ...p, ring: f.geometry.coordinates[0] })
}

// Every room polygon covering a point on its own floor.
export function roomsAt(lng, lat, floor) {
  const out = []
  for (const poly of ROOMS_BY_FLOOR.get(floorOf(floor)) ?? []) if (inRing(lng, lat, poly.ring)) out.push(poly)
  return out
}

// The vertical mover at a spot: a lift or stairs polygon covering it.
export function moverAt(lng, lat, floor) {
  for (const poly of roomsAt(lng, lat, floor)) {
    if (poly.kind === 'elevator') return 'lift'
    if (poly.kind === 'stairs') return 'stairs'
  }
  return null
}

// The vertical mover on a floor change, read along the line between the last
// point of the old floor and the first point of the new one: a stair polygon
// can sit between two path points whose own rooms are plain floors. A void
// (VD) polygon counts as the lift: the drop beside the lift lobby is where
// the router records the floor change. With no mover at all the change is a
// ramp or data noise and stays walking.
export function moverBetween(a, b) {
  const d = metresBetween(a, b)
  const n = Math.max(1, Math.ceil(d / 1.5))
  for (let i = 0; i <= n; i++) {
    const lng = a.lng + ((b.lng - a.lng) * i) / n
    const lat = a.lat + ((b.lat - a.lat) * i) / n
    for (const floor of [a.floor, b.floor]) {
      const mover = moverAt(lng, lat, floor)
      if (mover) return mover
      if (/VD\d/.test(String(roomsAt(lng, lat, floor).find((p) => /-VD/.test(p.code))?.code ?? ''))) return 'lift'
    }
  }
  return null
}

// The naming code a room polygon carries, pinned to the polygon's own
// building. A B6 code keeps the polygon's B6A/B6B; elsewhere the polygon's
// building is the truth and its ring can only confirm the floor.
const namingCode = (poly) => {
  const parsed = parseNamingCode(poly.code)
  if (!parsed) return null
  if (parsed.building === 'B6' || poly.building === 'B6A' || poly.building === 'B6B') return parsed.building === 'B6' ? { ...parsed, building: poly.building } : null
  return { ...parsed, building: poly.building }
}

// All naming codes the walk's room polygons carry, read only on the leg's
// own floor: the joint point where the leg meets a floor change belongs to
// the mover, not to this walk. A leg is named only by a code that matches
// its own floor. Void polygons (the atrium drops) are never naming
// evidence.
export function codesOnLeg(pts, start, end, floor) {
  const out = []
  for (let i = start; i <= end; i++) {
    if (pts[i].floor !== floor) continue
    for (const poly of cachedRooms(pts[i])) {
      if (/-VD\d/.test(String(poly.code))) continue
      const parsed = namingCode(poly)
      if (parsed) out.push({ ...parsed, floor: poly.floor, building: poly.building })
    }
  }
  return out
}

// The building a walk spot sits in, from code-matching room polygons only.
export function buildingAt(lng, lat, floor) {
  for (const poly of roomsAt(lng, lat, floor)) {
    if (/-VD\d/.test(String(poly.code))) continue
    if (codeMatches(poly)) return poly.building === 'B6A' || poly.building === 'B6B' ? poly.building : parseNamingCode(poly.code).building
  }
  return null
}

// All segments (bridge spliced in) as one ordered list of distinct points,
// each keeping its floor, indoor and covered flags. A point from a lift ride
// segment (MazeMap's fixed 21 s, under 3 m) is flagged as a shaft point.
// `at` is the router's own walked metres up to the point: each segment's
// recorded metres spread along its line, so step metres add up to the
// route total whatever the drawn line's length.
export function joinPath(segments) {
  const out = []
  let base = 0
  for (const seg of segments) {
    const floor = floorOf(seg.floor)
    const ride = seg.seconds >= 15 && seg.metres < 3
    const coords = (seg.coords ?? []).map(([lng, lat]) => ({ lng, lat }))
    const lens = coords.map((c, i) => (i ? metresBetween(coords[i - 1], c) : 0))
    const drawn = lens.reduce((t, l) => t + l, 0)
    const recorded = Number.isFinite(seg.metres) ? seg.metres : drawn
    let walked = 0
    coords.forEach(({ lng, lat }, i) => {
      walked += lens[i]
      const at = base + (drawn > 0 ? (recorded * walked) / drawn : (recorded * i) / Math.max(1, coords.length - 1))
      const last = out.at(-1)
      if (last && last.floor === floor && Math.abs(last.lat - lat) < 1e-9 && Math.abs(last.lng - lng) < 1e-9) return
      out.push({ lat, lng, floor, indoor: !!seg.indoor, covered: !!seg.covered, ride, at })
    })
    base += recorded
  }
  return out
}

const heading = (a, b) => Math.atan2(dx(a, b), dy(a, b))
const norm180 = (rad) => ((rad + Math.PI) % (2 * Math.PI)) - Math.PI
const TURN_RAD = (TURN_DEG * Math.PI) / 180

// Kinks shorter than KINK_M bend the path without being real turns: their
// middle point is dropped for direction reading only — leg metres stay
// exact. Points on different floors are never smoothed together: a floor
// change is a lift, a stair flight or a ramp, and must stay visible.
function smoothKinks(points) {
  const out = []
  for (const p of points) {
    const n = out.length
    if (n >= 2) {
      const [a, b] = [out[n - 2], out[n - 1]]
      if (
        a.floor === b.floor &&
        b.floor === p.floor &&
        a.crossing === b.crossing &&
        b.crossing === p.crossing &&
        metresBetween(a, b) < KINK_M &&
        metresBetween(b, p) < KINK_M &&
        Math.abs(norm180(heading(a, p) - heading(a, b))) < TURN_RAD / 2
      ) {
        out[n - 1] = p
        continue
      }
    }
    out.push(p)
  }
  return out
}

// Metres walked from the run's start up to each smoothed point, read from
// the router's metres (`at`), so legs keep every metre of the real walk.
const cumulative = (smoothed, run) => smoothed.map((p) => p.at - run[0].at)

const roomsCache = new Map()
const cachedRooms = (p) => {
  const key = `${p.floor}|${p.lng.toFixed(6)},${p.lat.toFixed(6)}`
  if (!roomsCache.has(key)) roomsCache.set(key, roomsAt(p.lng, p.lat, p.floor))
  return roomsCache.get(key)
}

const tagAt = (p) => p.building ?? (p.building = buildingAt(p.lng, p.lat, p.floor))
const keyAt = (p) => `${tagAt(p)}|${p.floor}|${p.indoor ? 'i' : p.covered ? 'c' : 'o'}`

// The building a leg runs through: the one whose code-matching rooms cover
// the most of its points, read only on the leg's own floor (walls shared
// between buildings can tag the first point as the neighbour; the joint
// point of a floor change belongs to the mover). Void polygons are never
// evidence: a leg over a void is the atrium, not a building. A leg whose
// only covered rooms are corridors numbered for another building is part
// of a bridge or link, not a building.
function buildingOf(pts, start, end, floor) {
  const counts = new Map()
  for (let i = start; i <= end; i++) {
    if (pts[i].floor !== floor) continue
    for (const poly of cachedRooms(pts[i])) {
      if (!codeMatches(poly) || /-VD\d/.test(String(poly.code))) continue
      counts.set(poly.building, (counts.get(poly.building) ?? 0) + 1)
    }
  }
  let best = null
  let bestN = 0
  for (const [b, n] of counts) if (n > bestN) { best = b; bestN = n }
  return best
}

// Floors 0 and 1 are both street level: MazeMap draws the outdoor plaza as
// floor 0 and the ground-floor doors as floor 1.
const GROUND = (f) => (f === 0 ? 1 : f)
const SHAFT_M = 2.5

// A stairs or lift polygon on the line between two points, on either floor.
function moverOnLine(a, b) {
  const n = Math.max(1, Math.ceil(metresBetween(a, b) / 1.5))
  for (let i = 0; i <= n; i++) {
    const lng = a.lng + ((b.lng - a.lng) * i) / n
    const lat = a.lat + ((b.lat - a.lat) * i) / n
    for (const floor of [a.floor, b.floor]) {
      const mover = moverAt(lng, lat, floor)
      if (mover) return mover
    }
  }
  return null
}

// How the walk changes floor between path[s] (its last point on the old
// floor) and path[e] (the point it walks on from): a lift ride, a stair
// flight, a ramp, or 'level' for a street-level 0 <-> 1 step that needs
// no instruction.
function moveKind(path, s, e) {
  for (let k = s + 1; k <= e; k++) if (path[k].ride) return 'lift'
  if (GROUND(path[s].floor) === GROUND(path[e].floor)) return 'level'
  // MazeMap can put the floor change at the foot of the flight, with the
  // flight itself as the first stretch walked on the new floor.
  const flight = (a, b) => (a && b && a.floor === b.floor ? moverOnLine(a, b) : null)
  return moverOnLine(path[s], path[e]) ?? flight(path[e], path[e + 1]) ?? flight(path[s - 1], path[s]) ?? 'ramp'
}

// The covered crossing in a run: the deck points (covered, not indoor)
// plus the walk either side of them through buildings that are never named
// (`through`). Untagged landings at the deck's ends stay out: MazeMap can
// record the same landing indoors one way and in the open the other.
function markCrossing(run, through) {
  const deck = run.map((p) => p.covered && !p.indoor)
  if (!deck.some(Boolean)) return run.map(() => false)
  const span = [...deck]
  // Point i stands for the stretch ending at it; the stretch is tagged at
  // its middle so both walking directions tag it the same.
  const passable = (i) => {
    if (i < 1) return false
    const [a, b] = [run[i - 1], run[i]]
    const tag = buildingAt((a.lng + b.lng) / 2, (a.lat + b.lat) / 2, b.floor)
    return through.has(tag)
  }
  for (let i = 1; i < run.length; i++) if (span[i - 1] && !span[i] && passable(i)) span[i] = true
  for (let i = run.length - 2; i >= 1; i--) if (span[i + 1] && !span[i] && passable(i)) span[i] = true
  return span
}

// A walk run (every point on one floor) cut into legs: where the building,
// exposure or crossing changes, or the direction bends by more than
// TURN_DEG (the turn opens the new leg). Legs under MERGE_M fold into the
// next one and take its attributes; a fold never crosses a crossing edge, so
// the crossing keeps its exact metres. `carry` is the metres of the floor
// change just before the run, walked as part of its first leg.
// With `even`, the run is cut in one fixed direction (west end first, then
// south) and the legs turned back to the walking direction, so a path
// walked either way splits at the same points. Prepared trips keep their
// checked wording and are cut as walked.
function runLegs(run, carry, through, even) {
  const [a, b] = [run[0], run.at(-1)]
  const backwards = a.lng > b.lng || (a.lng === b.lng && a.lat > b.lat)
  if (!even || !backwards) return cutRun(run, carry, through)
  const end = run.at(-1).at
  // A point's flags describe the stretch ending at it, so turned around
  // they move one point along.
  const flags = (p) => ({ indoor: p.indoor, covered: p.covered })
  const turn = (pts) => pts.map((p, i) => ({ ...p, ...flags(pts[i + 1] ?? p), at: end - p.at })).reverse()
  const legs = cutRun(turn(run), 0, through).reverse()
  for (const leg of legs) leg.points = leg.points.map((p) => ({ ...p, at: end - p.at })).reverse()
  if (legs[0]) legs[0].metres += carry
  return legs
}

function cutRun(run, carry, through) {
  const span = markCrossing(run, through)
  run.forEach((p, i) => { p.crossing = span[i] })
  const pts = smoothKinks(run)
  const cum = cumulative(pts, run)
  const floor = run[0].floor
  const key = (p) => (p.crossing ? 'crossing' : keyAt(p))
  // A point carries the attributes of the stretch that ends at it, so a
  // key change at point i opens the new leg at i - 1.
  const cuts = [0]
  for (let i = 1; i < pts.length; i++) {
    if (i > 1 && key(pts[i]) !== key(pts[i - 1])) { cuts.push(i - 1); continue }
    if (i === pts.length - 1) break
    const turn = Math.abs(norm180(heading(pts[i - 1], pts[i + 1]) - heading(pts[i - 1], pts[i])))
    if (turn > TURN_RAD) cuts.push(i + 1)
  }
  cuts.push(pts.length - 1)
  const joints = [...new Set(cuts)].sort((a, b) => a - b)
  // A leg's attributes are read just past its start: its first point is the
  // joint it shares with the leg before.
  const at = (start, end) => pts[Math.min(start + 1, end)]
  const keep = []
  let from = joints[0]
  for (let k = 0; k + 1 < joints.length; k++) {
    const [start, end] = [joints[k], joints[k + 1]]
    const next = joints[k + 2]
    const short = cum[end] - cum[from] < MERGE_M
    if (next != null && short && at(start, end).crossing === at(end, next).crossing) continue
    keep.push([from, end, start])
    from = end
  }
  return keep.map(([start, end, own], k) => {
    const p = at(own, end)
    return {
      type: 'leg',
      points: pts.slice(start, end + 1),
      metres: cum[end] - cum[start] + (k === 0 ? carry : 0),
      floor,
      indoor: p.indoor,
      covered: p.covered,
      crossing: !!p.crossing,
      building: p.crossing ? null : buildingOf(pts, own, end, floor),
    }
  })
}

// The walk as an ordered plan of legs and floor moves. A leg's floor is the
// floor of its own points: a walk never spans two floors. Every floor change
// that is not a street-level step is a move ({ kind: lift | stairs | ramp,
// from, to, at }), with the shaft points (lift ride segments, or the floor
// drops a step or two apart) inside it.
export function walkPlan(path, { through = new Set(['B9']), even = false } = {}) {
  if (!path || path.length < 2) return []
  const items = []
  let runStart = 0
  let carry = 0
  let i = 1
  const flush = (end) => {
    if (end > runStart) items.push(...runLegs(path.slice(runStart, end + 1), carry, through, even))
    else if (items.at(-1)) items.at(-1).metres += carry
    carry = 0
  }
  while (i < path.length) {
    if (path[i].floor === path[i - 1].floor) { i += 1; continue }
    const s = i - 1
    let e = i
    while (e + 1 < path.length && (path[e + 1].ride || (path[e + 1].floor !== path[e].floor && metresBetween(path[e], path[e + 1]) < SHAFT_M))) e += 1
    const kind = moveKind(path, s, e)
    const m = path[e].at - path[s].at
    flush(s)
    if (kind !== 'level') {
      const last = items.at(-1)
      if (last?.type === 'move') {
        last.to = path[e].floor
        if (kind === 'lift') last.kind = 'lift'
        last.metres += m
      } else {
        items.push({ type: 'move', kind, from: path[s].floor, to: path[e].floor, at: path[s], arrive: path[e], metres: 0 })
      }
    }
    carry = m
    runStart = e
    i = e + 1
  }
  flush(path.length - 1)
  return items
}

// The walking legs of a path, in order.
export const splitLegs = (path, opts) => walkPlan(path, opts).filter((item) => item.type === 'leg')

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
// each keeping its floor, indoor and covered flags.
export function joinPath(segments) {
  const out = []
  for (const seg of segments) {
    const floor = floorOf(seg.floor)
    for (const [lng, lat] of seg.coords ?? []) {
      const last = out.at(-1)
      if (last && last.floor === floor && Math.abs(last.lat - lat) < 1e-9 && Math.abs(last.lng - lng) < 1e-9) continue
      out.push({ lat, lng, floor, indoor: !!seg.indoor, covered: !!seg.covered })
    }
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

// Metres walked from the path's start up to each smoothed point, measured on
// the original path so the legs keep every metre of the real walk. A point
// that appears twice (stair/lift joints change floor on the same spot) takes
// its first walk distance; a point only in the smoothed set takes the largest
// distance at its coordinates.
function cumulative(smoothed, path) {
  let m = 0
  for (let i = 1; i < path.length; i++) {
    m += metresBetween(path[i - 1], path[i])
    const p = path[i]
    p.walk = m
    if (path[i - 1].lat === p.lat && path[i - 1].lng === p.lng) path[i - 1].walk = m
  }
  return smoothed.map((p) => {
    if (p.walk != null) return p.walk
    let best = 0
    for (const q of path) if (q.lat === p.lat && q.lng === p.lng && q.walk > best) best = q.walk
    return best
  })
}

const roomsCache = new Map()
const cachedRooms = (p) => {
  const key = `${p.floor}|${p.lng.toFixed(6)},${p.lat.toFixed(6)}`
  if (!roomsCache.has(key)) roomsCache.set(key, roomsAt(p.lng, p.lat, p.floor))
  return roomsCache.get(key)
}

const tagAt = (p) => p.building ?? (p.building = buildingAt(p.lng, p.lat, p.floor))
const keyAt = (p) => `${tagAt(p)}|${p.floor}|${p.indoor ? 'i' : p.covered ? 'c' : 'o'}`

// The floor a leg walks on: the majority floor of its points, so a leg that
// starts on a ramp joint (floor change on the same spot, no mover) is still
// worded with the floor it actually walks.
function floorOfLeg(pts, start, end) {
  const counts = new Map()
  for (let i = start; i <= end; i++) counts.set(pts[i].floor, (counts.get(pts[i].floor) ?? 0) + 1)
  let best = pts[start].floor
  let bestN = 0
  for (const [f, n] of counts) if (n > bestN || (n === bestN && f > best)) { best = f; bestN = n }
  return best
}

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

// One ordered array of legs; every path point belongs to exactly one leg and
// consecutive legs share their joint point.
export function splitLegs(path) {
  if (!path || path.length < 2) return []
  const pts = smoothKinks(path)
  const cum = cumulative(pts, path)

  // Cut points: where the key changes (first), else where the direction
  // bends by more than TURN_DEG (the turn opens the new leg).
  const cuts = [0]
  for (let i = 1; i < pts.length - 1; i++) {
    if (keyAt(pts[i]) !== keyAt(pts[i - 1])) { cuts.push(i); continue }
    const turn = Math.abs(norm180(heading(pts[i - 1], pts[i + 1]) - heading(pts[i - 1], pts[i])))
    if (turn > TURN_RAD) cuts.push(i + 1)
  }
  cuts.push(pts.length - 1)

  const joints = [...new Set(cuts)].sort((a, b) => a - b)
  // A short leg folds into the NEXT one: its metres are walked as part of the
  // next leg, so the metres of the path are never dropped. Zero-length legs
  // (floor changes on the same spot) fold too — but never across a floor
  // change: the boundary at a lift or stair flight must stay visible so the
  // step layer can word the ride.
  const keep = []
  for (let k = 0; k + 1 < joints.length; k++) {
    const start = joints[k]
    const end = joints[k + 1]
    if (k + 2 < joints.length && cum[end] - cum[start] < MERGE_M && pts[joints[k + 2]].floor === pts[end].floor) {
      // folded: next leg starts at this leg's start
      joints[k + 1] = start
      continue
    }
    keep.push([start, end])
  }
  return keep.map(([start, end]) => {
    const floor = floorOfLeg(pts, start, end)
    return {
      points: pts.slice(start, end + 1),
      metres: cum[end] - cum[start],
      floor,
      indoor: pts[start].indoor,
      covered: pts[start].covered,
      building: buildingOf(pts, start, end, floor),
      codes: codesOnLeg(pts, start, end, floor),
    }
  })
}

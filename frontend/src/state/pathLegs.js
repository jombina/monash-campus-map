// Pure: one ordered walk path and the legs it splits into for turn-by-turn
// steps. A leg is a stretch of the path that keeps the same building, floor
// and exposure (indoor/covered/open); a bend of more than TURN_DEG starts a
// new leg so turns can be worded as "Turn left, walk 12 m". Kinks shorter
// than KINK_M metres are smoothed away first; legs under MERGE_M metres are
// folded into the next one.

import campusRooms from '../data/campusRooms.json' with { type: 'json' }
import campusBuildings from '../data/campusBuildings.json' with { type: 'json' }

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

// Room polygons carry the building their floor really is on, so a point on
// Level 3 never reads as the building below. Stairs/elevator shafts count:
// the walk passes through them.
const ROOMS_BY_FLOOR = new Map()
for (const f of campusRooms.features ?? []) {
  const p = f.properties ?? {}
  if (!p.building) continue
  const fl = floorOf(p.floor)
  if (!ROOMS_BY_FLOOR.has(fl)) ROOMS_BY_FLOOR.set(fl, [])
  ROOMS_BY_FLOOR.get(fl).push([p.building, f.geometry.coordinates[0]])
}

// Building footprints (id only): the fallback for points outside any room,
// e.g. on a link bridge between two buildings.
const BUILDING_POLYS = (campusBuildings.features ?? [])
  .filter((f) => f.properties?.id)
  .map((f) => [f.properties.id, f.geometry.coordinates[0]])

const tagCache = new Map()
// Which building a path point sits in: its floor's room polygons first,
// the footprint second (null = outside, e.g. on a link).
export function buildingAt(lng, lat, floor) {
  const key = `${floor}|${lng.toFixed(6)},${lat.toFixed(6)}`
  if (tagCache.has(key)) return tagCache.get(key)
  let hit = null
  for (const [building, ring] of ROOMS_BY_FLOOR.get(floorOf(floor)) ?? []) {
    if (inRing(lng, lat, ring)) { hit = building; break }
  }
  if (hit == null) for (const [building, ring] of BUILDING_POLYS) {
    if (inRing(lng, lat, ring)) { hit = building; break }
  }
  tagCache.set(key, hit)
  return hit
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
// middle point is dropped for direction reading only — leg metres stay exact.
function smoothKinks(points) {
  const out = []
  for (const p of points) {
    const n = out.length
    if (n >= 2) {
      const [a, b] = [out[n - 2], out[n - 1]]
      if (metresBetween(a, b) < KINK_M && metresBetween(b, p) < KINK_M && Math.abs(norm180(heading(a, p) - heading(a, b))) < TURN_RAD / 2) {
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

const tagAt = (p) => p.building ?? (p.building = buildingAt(p.lng, p.lat, p.floor))
const keyAt = (p) => `${tagAt(p)}|${p.floor}|${p.indoor ? 'i' : p.covered ? 'c' : 'o'}`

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
  // (floor changes on the same spot) fold too.
  const keep = []
  for (let k = 0; k + 1 < joints.length; k++) {
    const start = joints[k]
    const end = joints[k + 1]
    if (k + 2 < joints.length && cum[end] - cum[start] < MERGE_M) {
      // folded: next leg starts at this leg's start
      joints[k + 1] = start
      continue
    }
    keep.push([start, end])
  }
  return keep.map(([start, end]) => ({
    points: pts.slice(start, end + 1),
    metres: cum[end] - cum[start],
    floor: pts[start].floor,
    indoor: pts[start].indoor,
    covered: pts[start].covered,
    building: buildingOf(pts, start, end),
  }))
}

// The building a leg runs through: the one covering most of its points
// (walls shared between buildings can tag the first point as the neighbour).
function buildingOf(pts, start, end) {
  const counts = new Map()
  for (let i = start; i <= end; i++) {
    const b = tagAt(pts[i])
    if (b != null) counts.set(b, (counts.get(b) ?? 0) + 1)
  }
  let best = null
  let bestN = 0
  for (const [b, n] of counts) if (n > bestN) { best = b; bestN = n }
  return best
}

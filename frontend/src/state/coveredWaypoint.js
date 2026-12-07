import { metresBetween } from './pathLegs.js'

// Pure: the indoor way in from an outdoor start (or out to an outdoor end)
// near B3. Covered walks into B3, climbs to Level 3 and goes on over the
// Level 3 bridge to B5, instead of walking the open ground. The waypoint is
// a B3 Level 3 room at the B3 end of that bridge; MazeMap routes both legs.
export const B3_LEVEL3_BRIDGE_END = { id: '1000772090', name: 'Room M3311', lat: 3.064113, lng: 101.601098, level: 3, building: 'B3' }

// B3 Level 1 room by the Guard House: MazeMap reaches it indoors, so a
// Covered walk can step into B3 here instead of walking B3's open side.
export const B3_GUARD_DOOR = { id: '1000771778', name: 'Room 3101', lat: 3.064816, lng: 101.601057, level: 1, building: 'B3' }

const NEAR_B3_M = 120

// Curated places say sub 'Outdoor' with no building; search rows say
// building 'Outdoor' (sub 'Outdoor · Level 1'). Both are outdoor spots.
const outdoor = (p) => !!p && (p.building === 'Outdoor' || (!p.building && String(p.sub ?? '').startsWith('Outdoor')))

const nearB3 = (p) => outdoor(p) && metresBetween(p, B3_LEVEL3_BRIDGE_END) <= NEAR_B3_M

// The waypoint when one end is an outdoor spot by B3 and the other end is
// not in B3 itself; otherwise null (the trip routes by itself).
export function coveredWaypoint(from, to) {
  const via = B3_LEVEL3_BRIDGE_END
  if (!nearB3(from) && !nearB3(to)) return null
  if (from?.building === 'B3' || to?.building === 'B3') return null
  if (outdoor(from) && outdoor(to)) return null
  return via
}

// Stop lists to try between the two ends: the bridge end alone, or the
// Guard House door first (last when the outdoor end is the destination).
export function coveredStops(from, to) {
  const via = coveredWaypoint(from, to)
  if (!via) return []
  return [[via], nearB3(from) ? [B3_GUARD_DOOR, via] : [via, B3_GUARD_DOOR]]
}

const samePoint = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6

// A segment walked straight back the way it came.
const retraces = (a, b) => samePoint(a.coords[0], b.coords.at(-1)) && samePoint(a.coords.at(-1), b.coords[0]) && a.floor === b.floor

// The two legs' segments as one walk, dropping the out-and-back to the
// waypoint room's door where the second leg retraces the first.
export function joinLegs(first, second) {
  const a = [...first]
  const b = [...second]
  while (a.length && b.length && retraces(a.at(-1), b[0])) {
    a.pop()
    b.shift()
  }
  return [...a, ...b]
}

// A leg's option with the fewest open metres: a leg's own Fastest can drop
// to the ground and walk outside where its Covered stays indoors.
export function leastOpenLeg(res) {
  const ok = [res?.covered, res?.fastest].filter((o) => o?.segments?.length)
  return ok.reduce((a, b) => (b.openMetres < a.openMetres ? b : a), ok[0] ?? null)
}

const round1 = (m) => Math.round(m * 10) / 10

// One covered option from consecutive leg options, summed like the
// backend summarises a walk.
export function joinedOption(...legs) {
  const segments = legs.slice(1).reduce((acc, leg) => joinLegs(acc, leg.segments), legs[0].segments)
  const sum = (pick) => segments.reduce((t, s) => t + (pick(s) ? s.metres : 0), 0)
  const seconds = segments.reduce((t, s) => t + (s.seconds ?? 0), 0)
  return {
    type: 'covered',
    via: null,
    segments,
    totalMetres: round1(sum(() => true)),
    minutes: Math.max(1, Math.round(seconds / 60)),
    openMetres: round1(sum((s) => !s.indoor)),
    indoorMetres: round1(sum((s) => s.indoor)),
    coveredMetres: 0,
    floors: [...new Set(segments.map((s) => Number(s.floor)))].sort((x, y) => x - y),
  }
}

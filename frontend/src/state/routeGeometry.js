// Pure geometry for route steps: the bridge spliced into the path, the turn
// between two legs and the side a destination sits on. No wording here.

import { metresBetween } from './pathLegs.js'

const M_PER_DEG = 111320
const COS = Math.cos((3.064 * Math.PI) / 180)
const TURN_RAD = (45 * Math.PI) / 180

const dx = (a, b) => (b.lng - a.lng) * M_PER_DEG * COS
const dy = (a, b) => (b.lat - a.lat) * M_PER_DEG
const heading = (a, b) => Math.atan2(dx(a, b), dy(a, b))
const norm180 = (rad) => ((rad + Math.PI) % (2 * Math.PI)) - Math.PI

// /route returns the covered bridge as option.bridgeLine, outside segments.
// Splice it in at the gap whose ends are nearest the bridge's ends, so the
// line, the 3D height and the bridge step all include it.
export function withBridge(option) {
  const segs = option?.segments ?? []
  const line = option?.bridgeLine
  if (!line?.coords?.length || !segs.length) return segs
  const [a, b] = [line.coords[0], line.coords.at(-1)]
  const d = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2
  let best = { i: segs.length, cost: Infinity, flip: false }
  for (let i = 0; i <= segs.length; i++) {
    const end = segs[i - 1]?.coords.at(-1)
    const start = segs[i]?.coords[0]
    for (const flip of [false, true]) {
      const [s0, s1] = flip ? [b, a] : [a, b]
      const cost = (end ? d(end, s0) : 0) + (start ? d(s1, start) : 0)
      if (cost < best.cost) best = { i, cost, flip }
    }
  }
  // Snap the bridge's ends to the path's neighbouring segment ends so the
  // joined path is continuous; its metres stay the recorded bridge length.
  const coords = [...(best.flip ? [...line.coords].reverse() : line.coords)]
  const prevEnd = segs[best.i - 1]?.coords.at(-1)
  const nextStart = segs[best.i]?.coords[0]
  if (prevEnd) coords[0] = prevEnd
  if (nextStart) coords[coords.length - 1] = nextStart
  const bridge = { ...line, covered: true, indoor: false, coords }
  return [...segs.slice(0, best.i), bridge, ...segs.slice(best.i)]
}

// The heading over the last (dir -1) or first (dir 1) stretch of a leg,
// measured across at least BACK_M metres so short kinks wash out.
const BACK_M = 6
function headingOver(points, dir) {
  if (!points || points.length < 2) return null
  if (dir < 0) {
    let i = points.length - 1
    let walked = 0
    while (i > 0 && walked < BACK_M) {
      walked += metresBetween(points[i - 1], points[i])
      i -= 1
    }
    return heading(points[i], points.at(-1))
  }
  let i = 0
  let walked = 0
  while (i < points.length - 1 && walked < BACK_M) {
    walked += metresBetween(points[i], points[i + 1])
    i += 1
  }
  return heading(points[0], points[i])
}

// Turn between two legs ('left', 'right' or null when the direction holds):
// the heading INTO the joint against the heading OUT of it, each read over a
// few metres so a data kink at the joint cannot fake a turn.
export function turnAt(prev, leg) {
  if (!prev) return null
  const into = headingOver(prev.points, -1)
  const out = headingOver(leg.points, 1)
  if (into == null || out == null) return null
  const turn = norm180(out - into)
  if (Math.abs(turn) < TURN_RAD) return null
  return turn > 0 ? 'right' : 'left'
}

// Which side the destination sits on at the end of a walk: the cross
// product of the final walking direction and the offset to the destination,
// read across the last kink so a data wiggle at the door cannot flip it.
export function entranceSide(points, to) {
  const n = points.length
  if (n < 2 || to?.lat == null) return null
  const b = points[n - 1]
  let a = points[n - 2]
  if (n >= 3 && metresBetween(a, b) < 2) a = points[n - 3] ?? a
  const cross = dx(a, b) * dy(b, to) - dy(a, b) * dx(b, to)
  return cross >= 0 ? 'right' : 'left'
}

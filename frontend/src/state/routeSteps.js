// Pure helpers: turn a /route option (fastest or covered) into numbered
// turn-by-turn walk steps built from the real path shape, and a flat path
// with per-step geometry for the map. Legs come from state/pathLegs.js; this
// file words them.

import { joinPath, splitLegs, metresBetween } from './pathLegs.js'
import { placeName, placeSub } from '../ui/format/placeName.js'
import { places } from '../data/places.js'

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
  // joined path is continuous; the snapped stretch is capped at the recorded
  // bridge length so the option's total metres hold (the ends can sit a
  // metre or two past the recorded bridge line).
  const coords = [...(best.flip ? [...line.coords].reverse() : line.coords)]
  const prevEnd = segs[best.i - 1]?.coords.at(-1)
  const nextStart = segs[best.i]?.coords[0]
  if (prevEnd) coords[0] = prevEnd
  if (nextStart) coords[coords.length - 1] = nextStart
  let used = 0
  const capped = [coords[0]]
  for (let i = 1; i < coords.length && used < (line.metres ?? Infinity); i++) {
    used += metresBetween({ lng: coords[i - 1][0], lat: coords[i - 1][1] }, { lng: coords[i][0], lat: coords[i][1] })
    capped.push(coords[i])
  }
  if (used > (line.metres ?? Infinity)) {
    // Trim the last stretch to the recorded length.
    const over = used - line.metres
    const a = capped[capped.length - 2] ?? coords[0]
    const b = capped[capped.length - 1]
    const v = [b[0] - a[0], b[1] - a[1]]
    const len = Math.hypot(v[0], v[1]) || 1
    const cut = Math.max(0, 1 - over / (len * M_PER_DEG * COS))
    capped[capped.length - 1] = [a[0] + v[0] * cut, a[1] + v[1] * cut]
  }
  const bridge = { ...line, covered: true, indoor: false, coords: capped }
  return [...segs.slice(0, best.i), bridge, ...segs.slice(best.i)]
}

// Turn between two legs (null when the direction holds): compare the
// heading of the walk INTO the joint with the heading OUT of it. Reading at
// the joint keeps the same side whichever leg lengths the path has.
function turnAt(prev, leg) {
  if (!prev) return null
  const a = prev.points.at(-2) ?? prev.points[0]
  const c = leg.points[0]
  const b = leg.points[1] ?? leg.points.at(-1)
  if (!a || !c || !b) return null
  const turn = norm180(heading(c, b) - heading(a, c))
  if (Math.abs(turn) < TURN_RAD) return null
  return turn > 0 ? 'right' : 'left'
}

// The first real turn of the route's own points, so "Leave Room 6307 and
// turn left" says what the corridor actually does, not only what the first
// leg's smoothing kept.
function firstTurn(path, firstLeg) {
  const inLeg = new Set(firstLeg?.points ?? [])
  for (let i = 1; i < path.length - 1; i++) {
    if (!inLeg.has(path[i]) && !inLeg.has(path[i + 1])) break
    const turn = norm180(heading(path[i], path[i + 1]) - heading(path[i - 1], path[i]))
    if (Math.abs(turn) > TURN_RAD) return turn > 0 ? 'right' : 'left'
  }
  return null
}

const turnWord = (side) => (side ? `Turn ${side}, ` : '')
const metres = (m) => `${Math.max(1, Math.round(m))} m`

// The campus place name for a building id, e.g. "B7 (Library)".
const PLACE_BY_BUILDING = new Map()
for (const p of [...places, { building: 'B6B' }]) {
  if (p.building && !PLACE_BY_BUILDING.has(p.building)) PLACE_BY_BUILDING.set(p.building, p.name)
}
const buildingName = (id) => (PLACE_BY_BUILDING.get(id) ? `${id} (${PLACE_BY_BUILDING.get(id)})` : id)

// Turn-by-turn steps: one walk step per leg of the real path, each carrying
// its own geometry, its dot at the leg's start and its real metres, so every
// metre of the path belongs to exactly one step. The first step leaves the
// origin, the last arrives; a floor change is its own lift instruction.
export function buildSteps(option, fromPlace, toPlace) {
  if (!option) return { steps: [], path: [] }
  const path = joinPath(withBridge(option))
  if (path.length < 2) return { steps: [], path }
  const legs = splitLegs(path)

  const from = fromPlace ?? null
  const to = toPlace ?? null
  const steps = []
  let prev = null

  for (let i = 0; i < legs.length; i++) {
    const leg = legs[i]
    const floorChange = prev && leg.floor !== prev.floor
    const buildingChange = prev && leg.building != null && prev.building != null && leg.building !== prev.building
    const bridge = leg.covered && !leg.indoor

    if (floorChange) {
      // The lift is its own instruction; the walk resumes with the next leg.
      steps.push(step('elevator', `Take the lift to Level ${leg.floor}`, `Lv ${leg.floor}`, 'lavender', leg.points[0], []))
    }

    let icon = 'directions_walk'
    let title = null
    let chipBg = 'mint'
    const turn = turnAt(prev, leg)
    if (!prev) {
      const name = placeName(from?.name) ?? 'your spot'
      // The leave step words the first real turn of the corridor ahead.
      const firstBend = firstTurn(path, legs[0])
      const side = firstBend ?? turn
      icon = 'door_front'
      title = side ? `Leave ${name} and turn ${side} into the corridor` : `Leave ${name} and go straight along the corridor`
    } else if (buildingChange && (leg.indoor || leg.covered) && !floorChange) {
      icon = bridge ? 'roofing' : 'door_front'
      title = bridge
        ? `Cross the Level ${leg.floor} bridge into ${buildingName(leg.building)}`
        : `${turnWord(turn)}Walk ${metres(leg.metres)} through the link into ${buildingName(leg.building)}`
    } else if (bridge) {
      icon = 'roofing'
      title = `Cross the Level ${leg.floor} bridge, ${metres(leg.metres)}`
    } else if (!leg.indoor && !leg.covered) {
      icon = 'wb_sunny'
      title = `${turnWord(turn)}Walk ${metres(leg.metres)} in the open`
      chipBg = 'coral'
    } else {
      title = `${turnWord(turn)}Walk ${metres(leg.metres)} along the ${leg.building ?? 'campus'} Level ${leg.floor} corridor`
    }

    const arrive = i === legs.length - 1
    if (arrive && to) {
      // The last leg keeps walking to the door, then arrival.
      const side = arrivalSide(leg, to)
      if (side) steps.push(step(to.building ? 'meeting_room' : 'place', `The ${placeName(to.name)} entrance is on your ${side}`, null, 'lavender', leg.points[0], []))
    }
    steps.push(step(icon, title, metres(leg.metres), chipBg, leg.points[0], leg.points, leg.indoor || leg.covered))

    if (arrive && to) {
      steps.push(step(to.building ? 'meeting_room' : 'place', `Arrive at ${placeName(to.name)}`, placeSub(to.sub) ?? null, 'lavender', leg.points.at(-1), [leg.points.at(-1)]))
    }
    prev = leg
  }

  return { steps, path }
}

function step(icon, title, chip, chipBg, point, points, covered = false) {
  return {
    icon,
    title,
    chip,
    chipBg,
    covered,
    point: point ? { lat: point.lat, lng: point.lng } : null,
    points: points.map((p) => ({ lat: p.lat, lng: p.lng, floor: p.floor })),
  }
}

// Which side the destination sits on at the end of the last leg: the cross
// product of the final walking direction and the offset to the destination.
function arrivalSide(leg, to) {
  const n = leg.points.length
  if (n < 2 || to?.lat == null) return null
  const a = leg.points[n - 2]
  const b = leg.points[n - 1]
  const cross = dx(a, b) * dy(b, to) - dy(a, b) * dx(b, to)
  if (Math.abs(cross) < 1) return null
  return cross > 0 ? 'right' : 'left'
}

// A graph-style /route response (waypoint fallback) becomes one option.
export function graphOption(route, fromPlace, toPlace) {
  const coords = (route.nodes ?? []).map((n) => [n.lng, n.lat])
  const metres = route.totalMinutes ? route.totalMinutes * 80 : metresBetween(fromPlace, toPlace)
  return {
    type: 'fastest',
    minutes: route.totalMinutes ?? Math.max(1, Math.round(metres / 80)),
    totalMetres: Math.round(metres),
    openMetres: Math.round(metres),
    indoorMetres: 0,
    floors: [fromPlace?.level, toPlace?.level].filter((v) => v != null),
    via: null,
    segments: coords.length > 1 ? [{ coords, metres: Math.round(metres), seconds: metres / 1.3, floor: toPlace?.level ?? 1, indoor: false }] : [],
  }
}

export const recommended = (options, weather) =>
  weather === 'Clear' || !options?.covered ? 'fastest' : 'covered'

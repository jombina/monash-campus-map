// Pure helpers: turn a /route option (fastest or covered) into numbered
// turn-by-turn walk steps built from the real path shape, and a flat path
// with per-step geometry for the map. Legs come from state/pathLegs.js; this
// file words them.

import { joinPath, splitLegs, metresBetween, moverBetween, buildingAt } from './pathLegs.js'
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
// heading of the walk INTO the joint with the heading OUT of it, each read
// over a few metres so a data kink at the joint cannot fake a turn.
// Reading at the joint keeps the same side whichever leg lengths the path
// has.
function turnAt(prev, leg) {
  if (!prev) return null
  const into = headingOver(prev.points, -1)
  const out = headingOver(leg.points, 1)
  if (into == null || out == null) return null
  const turn = norm180(out - into)
  if (Math.abs(turn) < TURN_RAD) return null
  return turn > 0 ? 'right' : 'left'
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

const metres = (m) => `${Math.max(1, Math.round(m))} m`

// The campus place name for a building id, e.g. "B7 (Library)". B6B has no
// mapped place, so it stays a bare id.
const PLACE_BY_BUILDING = new Map()
for (const p of [...places, { building: 'B6B', name: null }]) {
  if (p.building && p.name && !PLACE_BY_BUILDING.has(p.building)) PLACE_BY_BUILDING.set(p.building, p.name)
}
const buildingName = (id) => (PLACE_BY_BUILDING.has(id) ? `${id} (${PLACE_BY_BUILDING.get(id)})` : String(id))

// A building a step may name: B9 is only named on walks that start or end
// in it. Its Level 3 corridor is the covered way between B6A and B7 — the
// through-walk over it never says B9 or MMDAC.
const nameable = (building, from, to) =>
  building && (building !== 'B9' || [from?.building, to?.building].includes('B9')) ? building : null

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

// Two walking legs are one instruction when they share building, floor and
// exposure and hold no turn between them: "walk 16 m" + "walk 39 m" along
// the B6A Level 3 corridor is one "walk 55 m". An open leg carries no
// building of its own (a tag there is overhang noise, and a 0/1 floor
// difference is the router describing the same open plaza), so open legs
// merge on exposure alone.
const walkKey = (leg) => `${leg.indoor || leg.covered ? leg.building ?? '-' : 'open'}|${leg.indoor || leg.covered ? leg.floor : ''}|${leg.indoor ? 'i' : leg.covered ? 'c' : 'o'}`

// A turn is only worded where the corridor really bends: a leg of a
// couple of metres at a door or lift exit is a threshold wiggle.
const LEAD_M = 9

// The rides of a joined path: one lift or stair flight each. A ride starts
// at a floor change whose line has a mover (lift/stairs polygon, or a void
// where the router drops a floor beside the lift lobby); consecutive floor
// changes at one spot (f1 -> f2 -> f3 in the same shaft) are one ride.
// Changes with no mover are ramps or data noise and stay walking. Rides are
// detected on the raw path: a floor change recorded inside one exposure
// stretch (the outdoor lift tower) is still found.
function ridesOn(path) {
  const found = []
  let i = 1
  while (i < path.length) {
    if (path[i].floor === path[i - 1].floor) { i += 1; continue }
    const kind = moverBetween(path[i - 1], path[i])
    if (!kind) { i += 1; continue }
    const from = path[i - 1].floor
    let j = i
    // a floor change a step or two past the shaft door belongs to the same
    // ride (the router drops one floor per point inside the shaft)
    while (j + 1 < path.length && path[j + 1].floor !== path[j].floor && metresBetween(path[j], path[j + 1]) < 2.5 && moverBetween(path[j], path[j + 1]) === kind) j += 1
    const to = path[j].floor
    found.push({ kind, from, to, points: path.slice(i - 1, j + 1) })
    i = j + 1
  }
  // Consecutive rides at one spot are one flight: f4 -> f3 -> f2 -> f1 in
  // the same shaft words as "the lift from Level 4 to Level 1".
  const rides = []
  for (const ride of found) {
    const last = rides.at(-1)
    if (last && last.kind === ride.kind && metresBetween(last.points.at(-1), ride.points[0]) < 2.5) {
      last.to = ride.to
      last.points = [...last.points, ...ride.points.slice(1)]
    } else {
      rides.push(ride)
    }
  }
  return rides
}

// Turn-by-turn steps: one walk instruction per stretch of the real path that
// keeps the same building, floor and exposure and holds no real turn, each
// carrying its own geometry, its dot at its start and its real metres, so
// every metre of the path belongs to exactly one step. The first step leaves
// the origin, the last arrives; a real lift or stair flight is its own
// instruction (ramps and data noise stay walking); a covered leg that leaves
// the last named building is the bridge, worded with the building it
// reaches. The entrance line is the last step before "Arrive", its side read
// from the final heading at the door.
export function buildSteps(option, fromPlace, toPlace) {
  if (!option) return { steps: [], path: [] }
  const path = joinPath(withBridge(option))
  if (path.length < 2) return { steps: [], path }
  const legs = splitLegs(path)

  const from = fromPlace ?? null
  const to = toPlace ?? null
  const steps = []
  const rides = ridesOn(path)
  const ridePoints = new Set(rides.flatMap((r) => r.points))
  // Keyed by the ride's arrival point: the walk leg that opens on the new
  // floor starts exactly there, whichever leg carried the approach.
  const ridesByKey = new Map(rides.map((r) => [r.points[1] ?? r.points[0], r]))
  const emittedRides = new Set()
  let prev = null
  let arrived = false
  let i = 0

  // The entrance line is the last step before "Arrive". It is dropped when
  // the walk ends on a bridge crossing: the crossing's far door IS the
  // entrance, so a second line would say the same thing twice.
  const emitArrival = (leg, fromBridge = false) => {
    if (!to || arrived) return
    arrived = true
    const side = fromBridge ? null : entranceSide(leg, to)
    if (side) {
      steps.push(step(to.building ? 'meeting_room' : 'place', `The ${placeName(to.name)} entrance is on your ${side}`, null, 'lavender', leg.points.at(-1), []))
    }
    steps.push(step(to.building ? 'meeting_room' : 'place', `Arrive at ${placeName(to.name)}`, placeSub(to.sub) ?? null, 'lavender', leg.points.at(-1), [leg.points.at(-1)]))
  }

  while (i < legs.length) {
    const leg = legs[i]
    const last = i === legs.length - 1
    const bridge = leg.covered && !leg.indoor

    // --- a real vertical move becomes its own instruction ---
    // The ride is read from the path points the leg's joint sits on: legs
    // can blur where the floor changed (a leg that starts on the ramp and
    // walks the next floor labels itself with its majority floor). Each
    // ride is emitted once; a leg that merely starts on the ride's door
    // still walks its own metres afterwards.
    const ride = prev && !emittedRides.has(leg.points[0]) ? ridesByKey.get(leg.points[0]) : null
    if (ride) {
      emittedRides.add(leg.points[0])
      if (leg.points[0] === ride.points[0]) emittedRides.add(ride.points[1] ?? ride.points[0])
      const verb = ride.kind === 'lift' ? 'the lift' : 'the stairs'
      // The mover's building: the floor the ride leaves names it better
      // than the shaft (the arrival floor can be the lift lobby itself).
      const fromSpot = ride.points[0]
      const toSpot = ride.points.at(-1)
      const where = nameable(buildingAt(fromSpot.lng, fromSpot.lat, ride.from) ?? buildingAt(toSpot.lng, toSpot.lat, ride.to), from, to)
      const whereText = where ? ` in ${where}` : ''
      // Legs whose points all belong to the ride are the shaft: they are
      // spent. The first movement of the route: the leave step and the ride
      // are one instruction, its metres the walk up to the mover.
      const leaveStep = steps.length === 1 && steps[0].leave ? steps.pop() : null
      if (leaveStep) {
        const dir = ride.from < ride.to ? 'up' : 'down'
        const s = step(
          ride.kind === 'lift' ? 'elevator' : 'stairs',
          `Leave ${placeName(from?.name) ?? 'your spot'} and take ${verb} ${dir}${whereText} to Level ${ride.to}`,
          leaveStep.chip,
          'lavender',
          leg.points[0],
          leaveStep.points,
        )
        s.metres = leaveStep.metres
        steps.push(s)
      } else {
        steps.push(
          step(
            ride.kind === 'lift' ? 'elevator' : 'stairs',
            `Take ${verb} from Level ${ride.from} to Level ${ride.to}${whereText}`,
            `Lv ${ride.to}`,
            'lavender',
            leg.points[0],
            [],
          ),
        )
      }
      // The ride is the scene change: no turn is worded at its door. Legs
      // fully inside the ride carry no metres of their own and are spent.
      while (i < legs.length && legs[i].points.every((p) => ridePoints.has(p))) i += 1
      prev = legs[Math.min(i, legs.length - 1)] ?? prev
      if (i >= legs.length) {
        emitArrival({ points: ride.points })
        break
      }
      continue
    }

    // --- walking ---
    let icon = 'directions_walk'
    let title = null
    let chipBg = 'mint'
    let turn = null
    const sceneChange =
      prev && (leg.floor !== prev.floor || leg.indoor !== prev.indoor || leg.covered !== prev.covered || (leg.building ?? null) !== (prev.building ?? null))
    if (!prev) {
      icon = 'door_front'
      title = `Leave ${placeName(from?.name) ?? 'your spot'}`
    } else {
      // A turn is only worded where the corridor really bends: a leg of a
      // couple of metres at a door or lift exit is a threshold wiggle.
      turn = sceneChange || leg.metres < 3 ? null : turnAt(prev, leg)
      if (bridge) {
        icon = 'roofing'
        // The bridge crossing covers everything from the last named
        // building to the next named one: the covered deck and the link
        // corridor over it are one crossing. Legs are absorbed until the
        // walk next names a building other than the deck's own — the
        // destination's building at the far end counts as the arrival.
        let end = i
        let m = leg.metres
        while (end + 1 < legs.length) {
          const next = legs[end + 1]
          if (next.floor !== leg.floor) break
          if (next.indoor && next.building && next.building !== leg.building && next.building !== to?.building) break
          end += 1
          m += next.metres
        }
        const after = legs[end + 1]
        const into = nameable(after?.building ?? (to?.building ?? null), from, to)
        title = into ? `Cross the Level ${leg.floor} bridge into ${buildingName(into)}` : `Cross the Level ${leg.floor} bridge, ${metres(m)}`
        const crossed = legs.slice(i, end + 1)
        steps.push(step(icon, title, metres(m), chipBg, leg.points[0], crossed.flatMap((l) => l.points), true))
        i = end + 1
        prev = crossed.at(-1)
        if (i >= legs.length) emitArrival(prev, true)
        continue
      }
      if (!leg.indoor && !leg.covered) {
        icon = 'wb_sunny'
        chipBg = 'coral'
        const firstOpen = !steps.some((s) => s.title.startsWith('Cross the open path'))
        title = turn ? `Turn ${turn}, walk ${metres(leg.metres)} in the open` : firstOpen ? 'Cross the open path' : `Walk ${metres(leg.metres)} in the open`
      } else if (nameable(leg.building, from, to)) {
        title = `${turn ? `Turn ${turn}, ` : ''}Walk ${metres(leg.metres)} the ${leg.building} Level ${leg.floor} corridor`
      } else {
        title = `${turn ? `Turn ${turn}, ` : ''}Walk ${metres(leg.metres)}`
      }
    }

    // A short threshold walk at a door or lift exit (< LEAD_M, no turn of
    // its own) folds into the next walk on the same corridor: the lift's
    // 7 m exit stretch and the turn that follows are one instruction.
    const lead = steps.at(-1)
    if (lead?.mergeKey && lead.mergeKey === walkKey(leg) && !lead.turnWorded && (lead.metres ?? 0) < LEAD_M && steps.length > 1) {
      steps.pop()
      const m = (lead.metres ?? 0) + leg.metres
      title = `${turn ? `Turn ${turn}, ` : ''}Walk ${metres(m)}${title.endsWith('in the open') ? ' in the open' : title.replace(/^.*Walk \d+ m/, '')}`
      leg.metres = m
      chipBg = lead.chipBg
      icon = lead.icon
      const points = [...lead.points, ...leg.points.slice(1)]
      const s = step(icon, title, metres(m), chipBg, lead.points[0], points, lead.covered)
      s.mergeKey = walkKey(leg)
      s.metres = m
      s.turnWorded = !!turn
      steps.push(s)
      if (last) emitArrival({ ...leg, points })
      prev = leg
      i += 1
      continue
    }

    // The leave step keeps absorbing the walk up to the first real
    // instruction (a turn, a ride, a crossing): leaving a room and crossing
    // its corridor to the lift is one movement.
    const leaveStep = steps.length === 1 && steps[0].leave ? steps[0] : null
    if (leaveStep && !turn && !last && !ridesByKey.get(leg.points[0])) {
      leaveStep.metres = (leaveStep.metres ?? 0) + leg.metres
      leaveStep.chip = metres(leaveStep.metres)
      leaveStep.points = [...leaveStep.points, ...leg.points.slice(1)]
      prev = leg
      i += 1
      continue
    }

    // Merge straight walks: the same building, floor and exposure with no
    // real turn between them is one instruction, the last leg included —
    // the merged step carries the last leg's geometry, so the entrance
    // line and arrival still hang off its end.
    const lastWalk = steps.at(-1)
    if (lastWalk?.mergeKey && lastWalk.mergeKey === walkKey(leg) && !turn) {
      lastWalk.metres += leg.metres
      lastWalk.title = lastWalk.title.replace(/[Ww]alk \d+ m/, `Walk ${metres(lastWalk.metres)}`)
      lastWalk.chip = metres(lastWalk.metres)
      lastWalk.points = [...lastWalk.points, ...leg.points.slice(1)]
      prev = leg
      if (last) emitArrival(leg)
      i += 1
      continue
    }

    const covered = leg.indoor || leg.covered
    const s = step(icon, title, metres(leg.metres), chipBg, leg.points[0], leg.points, covered)
    s.mergeKey = walkKey(leg)
    s.metres = leg.metres
    s.turnWorded = !!turn
    if (!prev) s.leave = true
    steps.push(s)

    if (last) emitArrival(leg)
    prev = leg
    i += 1
  }
  if (!arrived && to) emitArrival({ points: [path.at(-1)] })

  // A threshold wiggle of a metre or two at a lift exit or a scene change
  // is not its own instruction: its metres join the previous walk, its
  // title metres kept in step.
  const cleaned = []
  for (const s of steps) {
    const isWalk = s.mergeKey != null || (s.leave && s.points.length > 1)
    const tiny = isWalk && !s.turnWorded && (s.metres ?? 0) < 3
    const holder = cleaned.findLast((t) => t.mergeKey != null || (t.leave && t.points.length > 1) || /take the (lift|stairs)/.test(t.title))
    if (tiny && holder && holder !== s) {
      holder.metres = (holder.metres ?? 0) + (s.metres ?? 0)
      holder.title = holder.title.replace(/[Ww]alk \d+ m/, `Walk ${metres(holder.metres)}`)
      holder.chip = holder.chip != null && /^Lv /.test(holder.chip) ? holder.chip : metres(holder.metres)
      holder.points = [...holder.points, ...s.points.slice(1)]
      continue
    }
    cleaned.push(s)
  }

  return { steps: cleaned, path }
}

// Which side the destination sits on at the end of the last leg: the cross
// product of the final walking direction and the offset to the destination.
// The final heading is read across the last kink so a data wiggle at the
// door cannot flip the side.
function entranceSide(leg, to) {
  const n = leg.points.length
  if (n < 2 || to?.lat == null) return null
  const b = leg.points[n - 1]
  let a = leg.points[n - 2]
  if (n >= 3 && metresBetween(a, b) < 2) a = leg.points[n - 3] ?? a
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

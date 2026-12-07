import { knownBridge } from '../data/bridges.js'
// Pure: turn a /route option (fastest or covered) into numbered
// turn-by-turn walk steps built from the real path shape, and a flat path
// with per-step geometry for the map. Legs come from pathLegs.js, their
// grouping into instructions from stepPlan.js; this file only words them.

import { joinPath, walkPlan, metresBetween, buildingAt } from './pathLegs.js'
import { withBridge, entranceSide } from './routeGeometry.js'
import { stepUnits } from './stepPlan.js'
import { placeName, placeSub } from '../ui/format/placeName.js'
import { applyStepWording } from './stepWording.js'
import { tagBridges, bridgeOn } from './bridgeOnPath.js'
import { SAMPLE_PAIRS } from '../data/sampleRoutes.js'

export { withBridge }

// Prepared trips keep the wording they were checked with.
const PREPARED = new Set(SAMPLE_PAIRS.map(([f, t]) => `${f}>${t}`))
const prepared = (from, to) => PREPARED.has(`${from?.id}>${to?.id}`)

// How a building is named where a step walks into it.
const INTO_NAME = { B7: 'the Library (B7)' }
const intoName = (id) => INTO_NAME[id] ?? id

const metres = (m) => `${Math.max(1, Math.round(m))} m`

// Floor 0 is the street-level plaza; MazeMap numbers it, signage does not.
const levelName = (f) => (f === 0 ? 'street level' : `Level ${f}`)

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

// "walk 58 m along the B6A Level 3 corridor", "walk 12 m in the open".
function walkClause(u) {
  const m = metres(u.metres)
  if (u.open) return `walk ${m} in the open`
  if (u.building) return `walk ${m} along the ${u.building} Level ${u.floor} corridor`
  return `walk ${m}`
}

const capital = (t) => t[0].toUpperCase() + t.slice(1)

const MOVE_ICON = { lift: 'elevator', stairs: 'stairs', ramp: 'trending_up' }

// "take the lift down in B6A to Level 1".
function moveClause(move, shown, next) {
  const where = shown(buildingAt(move.at.lng, move.at.lat, move.from) ?? buildingAt(move.arrive.lng, move.arrive.lat, move.to) ?? next?.legBuilding)
  const dir = move.to > move.from ? 'up' : 'down'
  return { verb: `take the ${move.kind} ${dir}${where ? ` in ${where}` : ''}`, dest: levelName(move.to) }
}

// Turn-by-turn steps. The first walk leaves the origin, and when the route's
// first movement is a lift the two are one instruction. Every other floor
// change is worded with the walk that follows it on the new floor. The
// entrance line is the step before "Arrive", its side read from the final
// heading at the door.
export function buildSteps(option, fromPlace, toPlace) {
  if (!option) return { steps: [], path: [] }
  const named = knownBridge(option.via)
  const joined = joinPath(withBridge(option))
  const path = named ? joined : tagBridges(joined)
  if (path.length < 2) return { steps: [], path }
  const from = fromPlace ?? null
  const to = toPlace ?? null
  // B9's Level 3 corridor is the covered way between B6A and B7: a walk
  // over it only names B9 when it starts or ends there.
  const through = new Set(['B9'].filter((b) => ![from?.building, to?.building].includes(b)))
  const shown = (b) => (b && /^B\d/.test(b) && !through.has(b) ? b : null)
  const units = stepUnits(walkPlan(path, { through, even: !prepared(from, to) }), { shown, to })
  const fromName = placeName(from?.name) ?? 'your spot'

  const steps = []
  let lastTurn = null
  let fromStreet = false
  const push = (s, u) => {
    steps.push(s)
    lastTurn = u?.turn ?? null
    if (s.points.length > 1) fromStreet = s.points.some((p) => p.floor === 0)
  }

  for (let i = 0; i < units.length; i++) {
    const u = units[i]
    const next = units[i + 1]
    if (i === 0 && u.kind !== 'walk') push(step('door_front', `Leave ${fromName}`, null, 'lavender', path[0], [path[0]]))

    if (u.kind === 'walk' && i === 0) {
      if (next?.kind === 'move' && next.move.kind === 'lift') {
        const { verb, dest } = moveClause(next.move, shown, units[i + 2])
        const on = dest.startsWith('Level') ? ` on Level ${u.floor}` : ''
        const s = step('elevator', `Leave ${fromName}${on} and ${verb} to ${dest === levelName(next.move.to) && on ? `reach ${dest}` : dest}`, metres(u.metres), 'lavender', u.points[0], u.points, u.covered)
        push(s, u)
        i += 1
        continue
      }
      push(step('door_front', `Leave ${fromName}`, metres(u.metres), 'lavender', u.points[0], u.points, u.covered), u)
      continue
    }

    if (u.kind === 'move') {
      const { verb, dest } = moveClause(u.move, shown, next)
      // A lift boarded straight from the street-level plaza: the step is
      // walking in at the door, the ride follows inside.
      const icon = u.move.kind === 'lift' && (fromStreet || u.move.from === 0) ? 'door_front' : MOVE_ICON[u.move.kind]
      if (next?.kind === 'walk') {
        push(step(icon, `${capital(verb)} to ${dest}, ${walkClause(next)}`, metres(next.metres), 'lavender', next.points[0], next.points, next.covered), next)
        i += 1
      } else {
        push(step(icon, `${capital(verb)} to ${dest}`, `Lv ${u.move.to}`, 'lavender', u.move.arrive, []))
      }
      continue
    }

    if (u.kind === 'crossing') {
      const into = u.into ?? next?.building ?? null
      const bridge = named ?? bridgeOn(u.points)
      const what = bridge && bridge.level === Number(u.floor) ? `Cross the ${bridge.label}` : 'Take the covered walkway'
      const title = `${what}${into ? ` into ${intoName(into)}` : ''}`
      push(step('roofing', title, metres(u.metres), 'mint', u.points[0], u.points, true), u)
      continue
    }

    if (u.approach) continue

    const again = u.turn && u.turn === lastTurn ? ' again' : ''
    const firstOpen = u.open && !u.turn && !steps.some((s) => /open path/.test(s.title))
    const title = u.turn ? `Turn ${u.turn}${again}, ${walkClause(u)}` : firstOpen ? 'Cross the open path' : capital(walkClause(u))
    push(step(u.open ? 'wb_sunny' : 'directions_walk', title, metres(u.metres), u.open ? 'coral' : 'mint', u.points[0], u.points, u.covered), u)
  }

  if (to) {
    const approach = units.at(-1)?.approach ? units.at(-1) : null
    const lastWalk = approach ?? steps.findLast((s) => s.points.length > 1)
    const end = path.at(-1)
    const name = placeName(to.name)
    const side = entranceSide(lastWalk?.points ?? path, to)
    const icon = to.building ? 'meeting_room' : 'place'
    const entrance = `the ${name}${/entrance$/i.test(name) ? '' : ' entrance'} is on your ${side}`
    if (approach) steps.push(step(icon, `Walk ${metres(approach.metres)}, ${entrance}`, metres(approach.metres), 'lavender', approach.points[0], approach.points, true))
    else if (side) steps.push(step(icon, capital(entrance), null, 'lavender', end, []))
    steps.push(step(icon, `Arrive at ${name}`, placeSub(to.sub) ?? null, 'lavender', end, [end]))
  }
  return { steps: applyStepWording(steps, option.stepWording), path }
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

// Pure: the walk plan (legs and floor moves, from pathLegs.js) grouped into
// step units, one per instruction. No wording here: routeSteps.js words
// the units.
//
// A unit is { kind: 'walk' | 'crossing' | 'move', points, metres, floor,
// open, building, turn, move }. `building` is the building the step may
// name (null when it names none), so two units read the same exactly when
// their keys match.

import { turnAt } from './routeGeometry.js'

// A leg this short with no turn of its own is a threshold wiggle at a door
// or lift exit, not an instruction.
const TINY_M = 3
const LOBBY_M = 5

const keyOf = (u) => `${u.open ? 'open' : u.building ?? '?'}|${u.floor}`

function legUnit(leg, prevLeg, shown) {
  const turn = prevLeg && leg.metres >= TINY_M ? turnAt(prevLeg, leg) : null
  return {
    kind: leg.crossing ? 'crossing' : 'walk',
    points: leg.points,
    metres: leg.metres,
    floor: leg.floor,
    open: !leg.indoor && !leg.covered,
    covered: leg.indoor || leg.covered,
    building: leg.crossing ? null : shown(leg.building),
    legBuilding: leg.building,
    turn,
  }
}

const join = (a, b) => {
  a.points = [...a.points, ...b.points.slice(1)]
  a.metres += b.metres
}

// After the crossing, one straight walk inside the destination building is
// the approach to its door: it is worded with the entrance line, so the
// crossing reads "into the Library (B7)" and keeps only its own metres.
function markApproach(units, to) {
  const c = units.findIndex((u) => u.kind === 'crossing')
  const tail = units[c + 1]
  if (c >= 0 && units.length === c + 2 && tail.kind === 'walk' && !tail.open && !tail.turn && tail.floor === units[c].floor && tail.legBuilding === to?.building) {
    tail.approach = true
    units[c].into = to.building
  }
  return units
}

// Plan items -> units. Walk legs merge while their keys match and no turn
// separates them; tiny legs join the walk before them; consecutive crossing
// legs are one crossing. `shown(building)` is the building a step may name.
export function stepUnits(plan, { shown, to }) {
  const units = []
  let prevLeg = null
  for (const item of plan) {
    if (item.type === 'move') {
      units.push({ kind: 'move', move: item, points: [], metres: 0, floor: item.to })
      prevLeg = null
      continue
    }
    // A few metres into a lift lobby or stair door are the door, not a
    // turn: they join the walk before them.
    if (item.metres < LOBBY_M && plan[plan.indexOf(item) + 1]?.type === 'move' && units.at(-1)?.kind === 'walk' && units.at(-1).floor === item.floor) {
      join(units.at(-1), item)
      prevLeg = item
      continue
    }
    const u = legUnit(item, prevLeg, shown)
    prevLeg = item
    const last = units.at(-1)
    if (last && last.kind === u.kind && last.kind === 'crossing') { join(last, u); continue }
    if (last?.kind === 'walk' && u.kind === 'walk') {
      // The first unit is the leave step: it names no building.
      const lastKey = units.length === 1 ? `${last.open ? 'open' : '?'}|${last.floor}` : keyOf(last)
      const uKey = units.length === 1 && !u.open ? `?|${u.floor}` : keyOf(u)
      if ((lastKey === uKey && !u.turn) || (u.metres < TINY_M && !u.turn)) { join(last, u); continue }
    }
    units.push(u)
  }
  return markApproach(units, to)
}

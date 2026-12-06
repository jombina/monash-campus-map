import { LIBRARY_L1, LIBRARY_L3, CANTEEN, nearestPlace } from '../data/places.js'
import { coveredWalkMinutes } from './leaveBy.js'

// Pure: the walk minutes the next-class card shows, from the same option
// and the same rounding as the Route compare card, so the two never differ.

const LIBRARY_IDS = new Set([LIBRARY_L1.id, LIBRARY_L3.id])

// Route compare prints Math.round(option.minutes), at least 1. Options
// without minutes fall back to the distance-based estimate.
export function optionMinutes(option) {
  const m = Number(option?.minutes)
  if (Number.isFinite(m) && m > 0) return Math.max(1, Math.round(m))
  return coveredWalkMinutes(option)
}

// Both Library entrances are the same destination for a class in "Library".
export const samePlace = (a, b) => a != null && b != null && (a === b || (LIBRARY_IDS.has(a) && LIBRARY_IDS.has(b)))

// The trip on screen already answers the walk when it ends at the class.
export function onScreenWalkMinutes(destId, { options, to } = {}) {
  if (!options || !samePlace(to?.id, destId)) return null
  return optionMinutes(options.covered ?? options.fastest)
}

// Where the user starts: the trip's From, else the snapped / located
// position, else the Canteen landmark. Returned as a routable place id.
export function originId({ from, snapPosition } = {}) {
  const p = from ?? snapPosition
  if (p?.id) return p.id
  if (p?.lat != null) return (nearestPlace(p.lat, p.lng) ?? CANTEEN).id
  return CANTEEN.id
}

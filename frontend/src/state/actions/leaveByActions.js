import { route } from '../../api/routeClient.js'
import { nearestPlace, CANTEEN, findPlace } from '../../data/places.js'
import { coveredWalkMinutes } from '../leaveBy.js'

// Covered walk minutes for the next upcoming class, fetched from GET /route
// (the same client routeActions uses). One call per destination per session:
// a module-level cache plus an in-flight map so StrictMode's double effect
// run (or a re-render while it answers) never doubles the fetch. No loops,
// no dispatch — the state layer reads the answer, it is not trip state.

const byDest = new Map()
const inFlight = new Map()

// Same origin rule as routeActions: the snapped position's nearest routable
// place; the Canteen landmark when nothing is snapped yet. The walk is
// estimated, so only the POI id matters, not the exact coordinates.
function originFromSnap(snapPosition) {
  const p = snapPosition ?? CANTEEN
  return (nearestPlace(p.lat, p.lng) ?? CANTEEN).id
}

// The next class's routable destination: its placeId when the backend
// resolved one, else its room/venue in the place list.
export function nextClassDestination(nextItem) {
  if (nextItem?.kind !== 'class') return null
  const raw = nextItem.raw ?? {}
  return raw.placeId ?? findPlace(raw.room ?? '')?.id ?? null
}

export async function fetchCoveredMinutes(nextItem, snapPosition) {
  const destId = nextClassDestination(nextItem)
  if (!destId) return null
  if (byDest.has(destId)) return byDest.get(destId)

  const fromId = originFromSnap(snapPosition)
  if (fromId === destId) return null // already there: no walk to time
  const key = `${fromId} -> ${destId}`
  if (inFlight.has(key)) return inFlight.get(key)

  const load = (async () => {
    let res = null
    try {
      res = await route(fromId, destId)
    } catch {
      return null
    }
    // Waypoint-graph answers carry no covered option and no metres.
    const minutes = coveredWalkMinutes(res?.covered ?? res?.fastest)
    byDest.set(destId, minutes)
    return minutes
  })()
  inFlight.set(key, load)
  try {
    return await load
  } finally {
    inFlight.delete(key)
  }
}

// The minutes cached so far, for reading without fetching.
export const cachedCoveredMinutes = (destId) => (destId != null && byDest.has(destId) ? byDest.get(destId) : undefined)

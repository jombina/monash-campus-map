import { findPlace } from '../../data/places.js'
import { withLibraryEntrance } from '../libraryEntrance.js'
import { optionMinutes } from '../tripWalk.js'

// Covered walk minutes for the next upcoming class, fetched from GET /route
// (the caller passes the route client). One call per origin -> destination
// (the Library's entrance follows the weather, so it is part of the key):
// a module-level cache plus an in-flight map so StrictMode's double effect
// run never doubles the fetch.

const byKey = new Map()
const inFlight = new Map()

// The next class's routable destination: its placeId when the backend
// resolved one, else its room/venue in the place list.
export function nextClassDestination(nextItem) {
  if (nextItem?.kind !== 'class') return null
  const raw = nextItem.raw ?? {}
  return raw.placeId ?? findPlace(raw.room ?? '')?.id ?? null
}

const routedDest = (destId, weather) => withLibraryEntrance({ id: destId }, weather).id

export const walkKey = (fromId, destId, weather) => `${fromId} -> ${routedDest(destId, weather)}`

export async function fetchCoveredMinutes(nextItem, fromId, weather, getRoute) {
  const destId = nextClassDestination(nextItem)
  if (!destId || !fromId) return null
  const toId = routedDest(destId, weather)
  if (fromId === toId) return null // already there: no walk to time
  const key = walkKey(fromId, destId, weather)
  if (byKey.has(key)) return byKey.get(key)
  if (inFlight.has(key)) return inFlight.get(key)

  const load = (async () => {
    let res = null
    try {
      res = await getRoute(fromId, toId)
    } catch {
      return null
    }
    // Waypoint-graph answers carry no covered option and no metres.
    const minutes = optionMinutes(res?.covered ?? res?.fastest)
    byKey.set(key, minutes)
    return minutes
  })()
  inFlight.set(key, load)
  try {
    return await load
  } finally {
    inFlight.delete(key)
  }
}

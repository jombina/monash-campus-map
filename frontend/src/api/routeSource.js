import { route } from './routeClient.js'
import { sampleRouteFor } from '../data/sampleRoutes.js'

// Where routes come from. Demo mode answers the bundled pairs offline and
// only goes live for other pairs; User mode always calls GET /route.
let bundled = false

export function setBundledRoutes(on) {
  bundled = on
}

export async function getRoute(fromId, toId) {
  const hit = bundled ? sampleRouteFor(fromId, toId) : null
  return hit ?? route(fromId, toId)
}

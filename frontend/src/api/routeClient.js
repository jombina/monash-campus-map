import { getJson, cacheGet, cachePut, hashKey } from './http.js'
import { fallbackRoutes } from '../data/fallbacks.js'

// GET /route — MazeMap indoor routing: fastest + covered options between two
// place ids. One try; on failure the prepared route for that pair (or the
// waypoint-graph style fallback in state) is used.
export async function route(fromId, toId) {
  const key = hashKey(['route', fromId, toId])
  const cached = cacheGet(key)
  if (cached) return cached
  const res = await getJson('/route', { from: fromId, to: toId })
  cachePut(key, res)
  return res
}

export function routeFallback(fromId, toId) {
  const hit = fallbackRoutes[`${fromId}|${toId}`]
  return hit ? structuredClone(hit) : null
}

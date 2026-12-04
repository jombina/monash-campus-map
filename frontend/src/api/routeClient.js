import { getJson, cacheGet, cachePut, hashKey } from './http.js'
import { fallbackRoutes } from '../data/fallbacks.js'

// GET /route — MazeMap indoor routing: fastest + covered options between two
// place ids. One try; on failure the prepared route for that pair (either
// direction) is used.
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
  if (hit) return structuredClone(hit)
  const back = fallbackRoutes[`${toId}|${fromId}`]
  return back ? reverseRoute(structuredClone(back)) : null
}

const reverseOption = (o) =>
  o && { ...o, floors: [...(o.floors ?? [])].reverse(), segments: o.segments.toReversed().map((s) => ({ ...s, coords: s.coords.toReversed() })) }

const reverseRoute = (r) => ({ ...r, from: r.to, to: r.from, fastest: reverseOption(r.fastest), covered: reverseOption(r.covered) })

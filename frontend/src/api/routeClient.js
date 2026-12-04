import { getJson, cacheGet, cachePut, hashKey } from './http.js'

// GET /route — MazeMap indoor routing: fastest + covered options between two
// place ids. One try, no prepared geometry.
export async function route(fromId, toId) {
  const key = hashKey(['route', fromId, toId])
  const cached = cacheGet(key)
  if (cached) return cached
  const res = await getJson('/route', { from: fromId, to: toId })
  cachePut(key, res)
  return res
}

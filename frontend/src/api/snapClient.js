import { postForm, cacheGet, cachePut, hashKey } from './http.js'
import { fallbackSnap } from '../data/fallbacks.js'

// POST /snap — photo of surroundings -> inferred position (with candidates).
// One try; on failure the prepared sample keeps the flow usable.
export async function snap(photoFile) {
  const key = hashKey(['snap', photoFile?.name, photoFile?.size])
  const cached = cacheGet(key)
  if (cached) return cached
  const form = new FormData()
  if (photoFile) form.append('photo', photoFile)
  const res = await postForm('/snap', form)
  cachePut(key, res)
  return res
}

export const snapFallback = () => structuredClone(fallbackSnap)

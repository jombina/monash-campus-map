import { postForm, cacheGet, cachePut, hashKey } from './http.js'

// POST /snap — photo of surroundings -> inferred position (with candidates).
// One try; failures are reported by the caller.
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

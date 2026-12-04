import { postForm, cacheGet, cachePut, hashKey } from './http.js'
import { fallbackTimetable } from '../data/fallbacks.js'

// POST /timetable — extract classes from a photo or pasted text; clarification
// rounds re-post draft + followUp (the user's normal-language answer).
// One try; on failure the prepared sample week keeps the flow usable.
export async function timetable({ photo, text, draft, followUp }) {
  const key = hashKey(['timetable', photo?.name, photo?.size, text, draft, followUp])
  const cached = cacheGet(key)
  if (cached) return cached
  const form = new FormData()
  if (photo) form.append('photo', photo)
  if (text) form.append('text', text)
  if (draft) form.append('draft', draft)
  if (followUp) form.append('followUp', followUp)
  const res = await postForm('/timetable', form)
  cachePut(key, res)
  return res
}

export const timetableFallback = () => structuredClone(fallbackTimetable())

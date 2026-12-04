import { postForm, getJson, cacheGet, cachePut, hashKey } from './http.js'
import { fallbackEvents } from '../data/fallbacks.js'

// POST /event — extract events from a poster photo or text; same clarification
// contract as /timetable (draft + followUp round-trip).
export async function createEvent({ photo, text, draft, followUp }) {
  const key = hashKey(['event', photo?.name, photo?.size, text, draft, followUp])
  const cached = cacheGet(key)
  if (cached) return cached
  const form = new FormData()
  if (photo) form.append('photo', photo)
  if (text) form.append('text', text)
  if (draft) form.append('draft', draft)
  if (followUp) form.append('followUp', followUp)
  const res = await postForm('/event', form)
  cachePut(key, res)
  return res
}

// GET /events — saved events, period = today | 7d | 2w | 1m | all.
export async function listEvents(period = '7d') {
  const key = hashKey(['events', period])
  const cached = cacheGet(key)
  if (cached) return cached
  const res = await getJson('/events', { period })
  cachePut(key, res)
  return res
}

export const eventsFallback = () => structuredClone(fallbackEvents())

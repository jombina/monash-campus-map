import { postForm, cacheGet, cachePut, hashKey } from './http.js'
import { fallbackAsk } from '../data/fallbacks.js'

// POST /ask — a question as text or recorded audio -> weather-aware route
// answer. Cached by input hash for 10 minutes (ILMU credit is limited).
export async function ask({ text, audio }) {
  const key = hashKey(['ask', text, audio?.name, audio?.size])
  const cached = cacheGet(key)
  if (cached) return cached
  const form = new FormData()
  if (text) form.append('text', text)
  if (audio) form.append('audio', audio)
  const res = await postForm('/ask', form, 30000)
  cachePut(key, res)
  return res
}

export const askFallback = () => structuredClone(fallbackAsk)

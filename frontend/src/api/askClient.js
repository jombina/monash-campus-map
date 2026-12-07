import { postForm, cacheGet, cachePut, hashKey } from './http.js'

// POST /ask — a question as text or recorded audio -> weather-aware route
// answer. Cached by input hash for 10 minutes (ILMU credit is limited).
// The backend waits up to 45 s for ILMU, so allow it a little longer.
export const ASK_TIMEOUT_MS = 50000

export async function ask({ text, audio }) {
  const key = hashKey(['ask', text, audio?.name, audio?.size])
  const cached = cacheGet(key)
  if (cached) return cached
  const form = new FormData()
  if (text) form.append('text', text)
  if (audio) form.append('audio', audio)
  const res = await postForm('/ask', form, ASK_TIMEOUT_MS)
  cachePut(key, res)
  return res
}

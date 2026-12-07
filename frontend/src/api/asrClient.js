import { postForm, TimeoutError } from './http.js'

// The backend rejects clips under 1 KB; nothing was really recorded.
const MIN_AUDIO_BYTES = 1024

// POST /api/asr — recorded question -> {ok, text} or {ok:false, message}.
// An unreachable server resolves {ok:false} with no message.
export async function transcribe(audio) {
  if (!audio || audio.size < MIN_AUDIO_BYTES) return { ok: false, message: "Didn't catch that - try again" }
  const form = new FormData()
  form.append('audio', audio, audio.type === 'audio/mp4' ? 'question.mp4' : 'question.webm')
  try {
    return await postForm('/api/asr', form, 30000)
  } catch (err) {
    if (err instanceof TimeoutError) return { ok: false, message: 'Getting your words took too long - try again' }
    if (err?.status) return { ok: false, message: `Voice upload failed: ${err.message}` }
    return { ok: false }
  }
}

import { postForm } from './http.js'

// POST /api/asr — recorded question -> {ok, text} or {ok:false, message}.
// An unreachable server resolves {ok:false} with no message.
export async function transcribe(audio) {
  const form = new FormData()
  form.append('audio', audio, audio.type === 'audio/mp4' ? 'question.mp4' : 'question.webm')
  try {
    return await postForm('/api/asr', form, 30000)
  } catch {
    return { ok: false }
  }
}

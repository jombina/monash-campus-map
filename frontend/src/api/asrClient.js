import { postForm } from './http.js'

// POST /api/asr — recorded question -> ILMU transcript. Resolves '' on any
// failure so the caller keeps the browser's words.
export async function transcribe(audio) {
  const form = new FormData()
  form.append('file', audio, audio.type === 'audio/mp4' ? 'question.mp4' : 'question.webm')
  try {
    const res = await postForm('/api/asr', form, 8000)
    return res?.ok ? String(res.text ?? '').trim() : ''
  } catch {
    return ''
  }
}

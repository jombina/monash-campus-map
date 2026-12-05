import { startRecording } from './audioRecorder.js'

// One spoken question: the browser's speech recognition gives live text while
// the same question is recorded. Resolves an outcome:
//   { text }                       words heard (browser transcript)
//   { text: '', error: 'denied' }  microphone blocked in browser settings
//   { text: '', error: 'stopped' } cancelled before any words were heard
//   { text: '', error: 'silent' }  no words heard in time
// Unless blocked or cancelled, `audio` is the recording (null if unavailable).
const Recognition = () => (typeof window !== 'undefined' ? window.SpeechRecognition ?? window.webkitSpeechRecognition : null)

export const canListen = () => !!Recognition()

let active = null

// onPartial(text) fires with the joined interim transcript on every result,
// so the UI can show the words while they are still being spoken.
export function listenOnce(timeoutMs = 9000, onPartial = () => {}) {
  const R = Recognition()
  if (!R) return Promise.resolve({ text: '', error: 'stopped' })
  active?.stop()
  return new Promise((resolve) => {
    const rec = new R()
    rec.lang = 'en-MY'
    rec.interimResults = true
    rec.maxAlternatives = 1
    let done = false
    let heard = '' // joined interim transcript so far
    let denied = false
    let recording = null
    const finish = (error = null) => {
      if (done) return
      done = true
      clearTimeout(timer)
      active = null
      try {
        rec.abort()
      } catch {
        // already stopped
      }
      const outcome = { text: heard.trim(), error }
      if (error === 'denied' || error === 'stopped') {
        recording?.cancel()
        resolve({ ...outcome, audio: null })
      } else {
        Promise.resolve(recording?.stop() ?? null).then((audio) => resolve({ ...outcome, audio }))
      }
    }
    // Words already heard when the mic cuts out stay in `heard` instead of
    // being dropped; the caller decides whether to use them.
    const timer = setTimeout(() => finish(heard.trim() ? null : 'silent'), timeoutMs)
    rec.onresult = (e) => {
      let text = ''
      for (let i = 0; i < e.results.length; i += 1) {
        const alt = e.results[i]?.[0]
        if (alt?.transcript) text += alt.transcript
      }
      heard = text
      onPartial(text.trim())
      if (e.results[e.results.length - 1]?.isFinal) finish()
    }
    rec.onerror = (e) => {
      if (e?.error === 'not-allowed' || e?.error === 'service-not-allowed') denied = true
      finish(denied ? 'denied' : heard.trim() ? null : 'silent')
    }
    rec.onend = () => finish(denied ? 'denied' : heard.trim() ? null : 'silent')
    // stop(send): cancel drops the question, send asks with what was heard.
    active = { stop: (send = false) => finish(send ? null : 'stopped') }
    try {
      rec.start()
      recording = startRecording()
    } catch {
      finish('silent')
    }
  })
}

// Stop the mic: cancel drops the question, send stops and asks with what was
// heard so far.
export const stopListening = () => active?.stop(false)
export const sendListening = () => active?.stop(true)

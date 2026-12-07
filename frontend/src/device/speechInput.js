import { startRecording } from './audioRecorder.js'
import { openMic } from './micAccess.js'

// One spoken question: the browser's speech recognition gives live text while
// the same question is recorded. Resolves an outcome:
//   { text }                       words heard (browser transcript)
//   { text: '', error: 'denied' }  microphone blocked (getUserMedia refused)
//   { text: '', error: 'stopped' } cancelled before any words were heard
//   { text: '', error: 'silent' }  no words heard in time
// Unless blocked or cancelled, `audio` is the recording (null if unavailable).
const Recognition = () => (typeof window !== 'undefined' ? window.SpeechRecognition ?? window.webkitSpeechRecognition : null)

export const canListen = () => !!Recognition()

let active = null

// Quiet time after a final result before the question is sent.
const PAUSE_MS = 2000

// onPartial(text) fires with the joined interim transcript on every result,
// so the UI can show the words while they are still being spoken.
export function listenOnce(timeoutMs = 9000, onPartial = () => {}) {
  const R = Recognition()
  if (!R) return Promise.resolve({ text: '', error: 'stopped' })
  active?.stop()
  return new Promise((resolve) => {
    let done = false
    let heard = '' // joined interim transcript so far
    let denied = false // only when the mic itself was refused
    let retried = false
    let recording = null
    let rec = null
    let timer = null
    let pause = null
    const finish = (error = null) => {
      if (done) return
      done = true
      clearTimeout(timer)
      clearTimeout(pause)
      active = null
      try {
        rec?.abort()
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
    // Safari stops recognition at once when the recorder holds the mic. With
    // no words yet, keep recording: Done or the timeout sends the clip to
    // speech to text instead.
    const ended = () => {
      if (denied) return finish('denied')
      if (heard.trim()) return finish()
      if (!recording) finish('silent')
    }
    // stop(send): cancel drops the question, send asks with what was heard.
    active = { stop: (send = false) => finish(send ? null : 'stopped') }

    const begin = () => {
      const current = new R()
      rec = current
      current.lang = 'en-MY'
      current.continuous = true
      current.interimResults = true
      current.maxAlternatives = 1
      current.onresult = (e) => {
        let text = ''
        for (let i = 0; i < e.results.length; i += 1) {
          const alt = e.results[i]?.[0]
          if (alt?.transcript) text += alt.transcript
        }
        heard = text
        onPartial(text.trim())
        // Safari marks the first words final at once, so a final result only
        // starts a short pause; the question ends on Done, the pause, or the
        // overall timeout.
        clearTimeout(pause)
        if (e.results[e.results.length - 1]?.isFinal) pause = setTimeout(() => finish(), PAUSE_MS)
      }
      current.onerror = (e) => {
        const notAllowed = e?.error === 'not-allowed' || e?.error === 'service-not-allowed'
        // Right after the grant some phones still refuse once: try one more time.
        if (notAllowed && !retried && !heard) {
          retried = true
          current.onend = null
          current.onerror = null
          begin()
          return
        }
        ended()
      }
      current.onend = ended
      try {
        current.start()
      } catch {
        finish('silent')
      }
    }

    openMic().then(({ stream, denied: refused }) => {
      if (done) {
        stream?.getTracks().forEach((track) => track.stop())
        return
      }
      if (refused) {
        denied = true
        finish('denied')
        return
      }
      // Words already heard when the mic cuts out stay in `heard` instead of
      // being dropped; the caller decides whether to use them.
      timer = setTimeout(() => finish(heard.trim() ? null : 'silent'), timeoutMs)
      recording = startRecording(stream)
      begin()
    })
  })
}

// Stop the mic: cancel drops the question, send stops and asks with what was
// heard so far.
export const stopListening = () => active?.stop(false)
export const sendListening = () => active?.stop(true)

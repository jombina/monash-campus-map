// One spoken question via the browser's speech recognition. Resolves the
// transcript, or null when unsupported, denied, silent or stopped.
const Recognition = () => (typeof window !== 'undefined' ? window.SpeechRecognition ?? window.webkitSpeechRecognition : null)

export const canListen = () => !!Recognition()

let active = null

export function listenOnce(timeoutMs = 9000) {
  const R = Recognition()
  if (!R) return Promise.resolve(null)
  active?.stop()
  return new Promise((resolve) => {
    const rec = new R()
    rec.lang = 'en-MY'
    rec.interimResults = false
    rec.maxAlternatives = 1
    let done = false
    const finish = (text) => {
      if (done) return
      done = true
      clearTimeout(timer)
      active = null
      try {
        rec.abort()
      } catch {
        // already stopped
      }
      resolve(text?.trim() || null)
    }
    const timer = setTimeout(() => finish(null), timeoutMs)
    rec.onresult = (e) => finish(e.results?.[0]?.[0]?.transcript)
    rec.onerror = () => finish(null)
    rec.onend = () => finish(null)
    active = { stop: () => finish(null) }
    try {
      rec.start()
    } catch {
      finish(null)
    }
  })
}

export const stopListening = () => active?.stop()

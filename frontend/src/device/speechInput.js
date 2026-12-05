// One spoken question via the browser's speech recognition. Resolves the
// transcript, or null when unsupported, denied, silent or stopped.
const Recognition = () => (typeof window !== 'undefined' ? window.SpeechRecognition ?? window.webkitSpeechRecognition : null)

export const canListen = () => !!Recognition()

let active = null

// onPartial(text) fires with the joined interim transcript on every result,
// so the UI can show the words while they are still being spoken.
export function listenOnce(timeoutMs = 9000, onPartial = () => {}) {
  const R = Recognition()
  if (!R) return Promise.resolve(null)
  active?.stop()
  return new Promise((resolve) => {
    const rec = new R()
    rec.lang = 'en-MY'
    rec.interimResults = true
    rec.maxAlternatives = 1
    let done = false
    let lastHeard = ''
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
    rec.onresult = (e) => {
      let text = ''
      for (let i = 0; i < e.results.length; i += 1) {
        const alt = e.results[i]?.[0]
        if (alt?.transcript) text += alt.transcript
        if (e.results[i].isFinal) {
          lastHeard = text
          finish(text)
          return
        }
      }
      if (text) {
        lastHeard = text
        onPartial(text.trim())
      }
    }
    rec.onerror = () => finish(null)
    rec.onend = () => finish(lastHeard || null)
    active = { stop: () => finish(null) }
    try {
      rec.start()
    } catch {
      finish(null)
    }
  })
}

export const stopListening = () => active?.stop()

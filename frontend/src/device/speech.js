// Reply playback: ILMU TTS audio when the backend sent one, otherwise the
// browser's built-in voice.
const synth = () => (typeof window !== 'undefined' ? window.speechSynthesis : null)

export const canSpeak = (audioUrl) => !!audioUrl || !!synth()

function speakLocal(text, onEnd) {
  const s = synth()
  if (!s || !text) return
  s.cancel()
  const u = new SpeechSynthesisUtterance(text)
  const voices = s.getVoices()
  u.voice = voices.find((v) => v.lang === 'en-GB') ?? voices.find((v) => v.lang === 'en-US') ?? null
  u.lang = u.voice?.lang ?? 'en-GB'
  u.rate = 1
  u.onend = onEnd ?? null
  u.onerror = onEnd ?? null
  s.speak(u)
}

export function speak(text, audioUrl, onEnd) {
  if (!audioUrl) return speakLocal(text, onEnd)
  new Audio(audioUrl).play().catch(() => speakLocal(text, onEnd))
}

export function stopSpeaking() {
  synth()?.cancel()
}

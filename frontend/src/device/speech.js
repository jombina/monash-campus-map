// Reply playback: ILMU TTS audio when the backend sent one, otherwise the
// browser's built-in voice.
const synth = () => (typeof window !== 'undefined' ? window.speechSynthesis : null)

export const canSpeak = (audioUrl) => !!audioUrl || !!synth()

function speakLocal(text) {
  const s = synth()
  if (!s || !text) return
  s.cancel()
  const u = new SpeechSynthesisUtterance(text)
  const voices = s.getVoices()
  u.voice = voices.find((v) => v.lang === 'en-GB') ?? voices.find((v) => v.lang === 'en-US') ?? null
  u.lang = u.voice?.lang ?? 'en-GB'
  u.rate = 1
  s.speak(u)
}

export function speak(text, audioUrl) {
  if (!audioUrl) return speakLocal(text)
  new Audio(audioUrl).play().catch(() => speakLocal(text))
}

import { useCallback, useEffect, useState } from 'react'
import { canSpeak, speak, stopSpeaking } from '../device/speech.js'

// Latched step audio: turn it on once and every step from then on is read
// out automatically as it becomes current (tick or rewind), until the audio
// button is pressed again. The current step instruction is passed in as
// text; each change re-triggers the read.
export function useSpeakStep(text) {
  const [on, setOn] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const available = canSpeak()

  const toggle = useCallback(() => {
    setOn((v) => {
      if (v) {
        stopSpeaking()
        setSpeaking(false)
      }
      return !v
    })
  }, [])

  useEffect(() => {
    if (!on || !text) return
    setSpeaking(true)
    speak(text, null, () => setSpeaking(false))
  }, [on, text])

  // Leaving the sheet (walk done) stops any playback mid-sentence.
  useEffect(() => () => stopSpeaking(), [])

  return { speaking, on, available, toggle }
}

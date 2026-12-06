import { useCallback, useEffect, useState } from 'react'
import { canSpeak, speak, stopSpeaking } from '../device/speech.js'

export function useSpeakStep() {
  const [speaking, setSpeaking] = useState(false)
  const available = canSpeak()

  const toggle = useCallback((text) => {
    if (speaking) {
      stopSpeaking()
      setSpeaking(false)
      return
    }
    setSpeaking(true)
    speak(text, null, () => setSpeaking(false))
  }, [speaking])

  useEffect(() => () => stopSpeaking(), [])

  return { speaking, available, toggle }
}

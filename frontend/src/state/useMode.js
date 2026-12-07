import { useCallback, useState } from 'react'
import { loadInitialMode, saveMode, clearMode } from './modeStore.js'
import { resetTipsHint } from './useTips.js'

// Current mode for the app shell: null shows the entry screen.
export function useMode() {
  const [mode, setMode] = useState(loadInitialMode)
  const choose = useCallback((next) => {
    saveMode(next)
    resetTipsHint()
    setMode(next)
  }, [])
  const switchMode = useCallback(() => {
    clearMode()
    setMode(null)
  }, [])
  return { mode, choose, switchMode }
}

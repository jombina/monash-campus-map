import { useCallback, useEffect, useRef, useState } from 'react'
import { readLocal, writeLocal, removeLocal } from '../device/storage.js'

export const TIPS_SEEN_KEY = 'naung.tipsSeen'
// Each mode choice starts with the "?" highlighted again.
export const resetTipsHint = () => removeLocal(TIPS_SEEN_KEY)
const FIRST_OPEN_MS = 1800
// Panels the first-visit highlight may appear over.
const CALM_PANELS = [null, 'route', 'snap']

// The tips card is one of the panels. Closing it brings back an open route
// comparison. `snapStep` is the step Snap opens on, reset once Snap closes.
export function useTips({ panel, hasRoute, openPanel }) {
  const before = useRef(null)
  const [snapStep, setSnapStep] = useState('choose')
  if (panel !== 'snap' && snapStep !== 'choose') setSnapStep('choose')

  // First visit: the "?" button is highlighted once (both modes). Opening
  // the card, or tapping anywhere else, ends it.
  const [hint, setHint] = useState(false)
  const panelNow = useRef(panel)
  useEffect(() => {
    panelNow.current = panel
  })
  useEffect(() => {
    if (readLocal(TIPS_SEEN_KEY)) return undefined
    const t = setTimeout(() => {
      if (!CALM_PANELS.includes(panelNow.current)) return
      writeLocal(TIPS_SEEN_KEY, '1')
      setHint(true)
    }, FIRST_OPEN_MS)
    return () => clearTimeout(t)
  }, [])
  const dismissHint = useCallback(() => setHint(false), [])

  const open = useCallback(() => {
    setHint(false)
    before.current = panel
    openPanel('tips')
  }, [panel, openPanel])

  const close = useCallback(() => {
    openPanel(before.current === 'route' && hasRoute ? 'route' : null)
  }, [hasRoute, openPanel])
  const openSnap = useCallback(
    (step) => {
      setSnapStep(step)
      openPanel('snap')
    },
    [openPanel],
  )

  return { open, close, openSnap, snapStep, hint, dismissHint }
}

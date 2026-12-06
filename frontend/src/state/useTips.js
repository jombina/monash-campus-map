import { useCallback, useRef, useState } from 'react'

// The tips card is one of the panels. Closing it brings back an open route
// comparison. `snapStep` is the step Snap opens on, reset once Snap closes.
export function useTips({ panel, hasRoute, openPanel }) {
  const before = useRef(null)
  const [snapStep, setSnapStep] = useState('choose')
  if (panel !== 'snap' && snapStep !== 'choose') setSnapStep('choose')

  const open = useCallback(() => {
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

  return { open, close, openSnap, snapStep }
}

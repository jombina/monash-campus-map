import { useEffect, useRef } from 'react'
import { isUserMode } from './mode.js'
import { previewFor } from './sampleMoment.js'
import { startSample, startUser } from './actions/modeStartActions.js'

// Runs the mode's opening once per mount, and in Demo mode keeps the map
// drawing the option the weather recommends while Route compare is open.
export function useModeSetup(mode, trip) {
  const tripRef = useRef(trip)
  useEffect(() => {
    tripRef.current = trip
  })

  useEffect(() => {
    let current = true
    if (isUserMode(mode)) startUser(tripRef.current, () => current)
    else startSample(tripRef.current)
    return () => {
      current = false
    }
  }, [mode])

  const { weather, options, panel, previewRoute } = trip
  useEffect(() => {
    if (!isUserMode(mode) && options && panel === 'route') previewRoute(previewFor(weather))
  }, [mode, weather, options, panel, previewRoute])
}

import { useEffect, useRef } from 'react'
import { isUserMode } from './mode.js'
import { recommendedRoute } from './recommend.js'
import { startSample, startUser } from './actions/modeStartActions.js'

// Runs the mode's opening once per mount, and in both modes keeps the map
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
    if (options && panel === 'route') previewRoute(recommendedRoute(options, weather))
  }, [weather, options, panel, previewRoute])
}

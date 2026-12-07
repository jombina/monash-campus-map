import { useEffect, useRef } from 'react'
import { isUserMode } from './mode.js'
import { recommendedRoute } from './recommend.js'
import { staleEntrance } from './libraryEntrance.js'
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

  const { weather, options, panel, previewRoute, from, to, asked, walking, replanRoute } = trip

  // A weather change can move the Library entrance. Replan unless the user is
  // already walking the route; a closed sheet stays closed.
  useEffect(() => {
    if (!options || (walking && panel !== 'route')) return
    const wanted = asked ?? { from, to }
    if (staleEntrance(wanted, { from, to }, weather)) replanRoute(wanted.from, wanted.to, { panel: panel === 'route' ? 'route' : false })
    // Only the weather triggers this; route changes already use the current one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weather])
  useEffect(() => {
    if (options && panel === 'route') previewRoute(recommendedRoute(options, weather))
  }, [weather, options, panel, previewRoute])
}

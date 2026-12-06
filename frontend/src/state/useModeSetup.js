import { useEffect, useRef } from 'react'
import { isUserMode } from './mode.js'
import { previewFor } from './sampleMoment.js'
import { staleEntrance } from './libraryEntrance.js'
import { startSample, startUser } from './actions/modeStartActions.js'
import { reentrance } from './libraryEntrance.js'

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
    if (options && panel === 'route') previewRoute(previewFor(weather))
  }, [weather, options, panel, previewRoute])

  // A weather change re-routes an open comparison to the Library entrance
  // that weather uses, so the card, the line and the map agree at once.
  const lastWeather = useRef(weather)
  useEffect(() => {
    if (lastWeather.current === weather) return
    lastWeather.current = weather
    const { options: open, panel: shown, from, to, planFromTo } = tripRef.current
    if (!open || shown !== 'route') return
    const nextFrom = reentrance(from, weather)
    const nextTo = reentrance(to, weather)
    if (nextFrom || nextTo) planFromTo(nextFrom ?? from, nextTo ?? to)
  }, [weather])
}

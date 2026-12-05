import { useCallback, useEffect, useMemo, useRef } from 'react'
import { makeUsageLogger } from './actions/usageActions.js'
import { routeViewedProps } from './usageEvents.js'

// Watches trip state and logs User mode events once per change:
// session_start, timetable_added, route_viewed, route_started, arrived.
// helped and the tour events are logged by the caller.
export function useUsageLog({ enabled, timetable, options, panel, chosen, arrived }) {
  const log = useMemo(() => makeUsageLogger(enabled), [enabled])
  const seen = useRef({ session: null, timetable, viewed: null, started: null, arrived: null })

  // Guarded by ref so StrictMode's double effect run logs one session.
  useEffect(() => {
    if (seen.current.session === log) return
    seen.current.session = log
    log('session_start', {})
  }, [log])

  useEffect(() => {
    if (timetable === seen.current.timetable) return
    seen.current.timetable = timetable
    if (timetable?.length) log('timetable_added', { classes: timetable.length })
  }, [timetable, log])

  useEffect(() => {
    if (!options || panel !== 'route' || seen.current.viewed === options) return
    seen.current.viewed = options
    log('route_viewed', routeViewedProps(options))
  }, [options, panel, log])

  useEffect(() => {
    if (!options || !chosen || seen.current.started === options) return
    seen.current.started = options
    log('route_started', { option: chosen })
  }, [options, chosen, log])

  useEffect(() => {
    if (!arrived || !options || seen.current.arrived === options) return
    seen.current.arrived = options
    log('arrived', { option: chosen ?? null })
  }, [arrived, options, chosen, log])

  const logHelped = useCallback((answer) => log('helped', { answer }), [log])
  const logTourStep = useCallback((step) => log('tour_step', { step }), [log])
  const logTourSkip = useCallback((step) => log('tour_skipped', { step }), [log])
  return { logHelped, logTourStep, logTourSkip }
}

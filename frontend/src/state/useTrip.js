import { useCallback, useEffect, useMemo, useState, useReducer } from 'react'
import { places } from '../data/places.js'
import { buildSteps } from './routeSteps.js'
import { initial, reducer, traceChips } from './tripState.js'
import { loadSaved, saveData } from './savedData.js'
import { makeAskActions } from './actions/askActions.js'
import { makeRouteActions } from './actions/routeActions.js'
import { makeSnapActions } from './actions/snapActions.js'
import { makeTimetableActions } from './actions/timetableActions.js'
import { makeClassActions } from './actions/classActions.js'
import { applyClassEdits, withKeys } from './classes.js'
import { makeEventsActions } from './actions/eventsActions.js'
import { makeLocateActions } from './actions/locateActions.js'
// useTrip: holds state + reducer and wires in the action modules
// (src/state/actions/), which own the API calls and orchestration. Refs
// (weather, snapped position) let actions read live values without stale
// closures.

export { traceChips }

const WEATHER_CYCLE = ['Clear', 'Rain', 'Haze', 'Hot']

// live = User mode: only the student's own data, kept on the phone.
export function useTrip({ live = false } = {}) {
  const [state, dispatch] = useReducer(reducer, live, (own) => (own ? { ...initial, ...loadSaved() } : initial))
  const [weather, setWeather] = useState('Clear')
  const [weatherSweep, setWeatherSweep] = useState(0)

  // Actions are rebuilt when weather or the snapped position changes, so
  // each call resolves with the values from the latest render (no stale
  // closures, no refs handed to the action factories).
  const { planRoute, chooseRoute, originFromSnap, planFromTo, planToClass } = useMemo(
    () => makeRouteActions(dispatch, weather, state.snapPosition),
    [weather, state.snapPosition],
  )
  const { runAsk, routeAsk } = useMemo(
    () => makeAskActions(dispatch, { planRoute, snapStart: state.snapPosition ? originFromSnap() : null, live }),
    [planRoute, originFromSnap, state.snapPosition, live],
  )
  const { runSnap, pickAlternative } = makeSnapActions(dispatch, live)
  const { sendTimetable, applyTimetable } = makeTimetableActions(dispatch, live)
  const classActions = useMemo(() => makeClassActions(dispatch), [])
  const classes = useMemo(() => applyClassEdits(withKeys(state.timetable), state.classEdits), [state.timetable, state.classEdits])
  const { ensureEvents, sendEvent, addEventPoster } = makeEventsActions(dispatch)
  const { locateMe, choosePlace } = makeLocateActions(dispatch)

  // The one-panel rule: every open/close goes through the reducer's single
  // `panel` field; route/locate/snap results also land here.
  const openPanel = useCallback((panel) => dispatch({ type: 'panel', panel }), [])

  const cycleWeather = useCallback(() => {
    setWeather((w) => {
      const next = WEATHER_CYCLE[(WEATHER_CYCLE.indexOf(w) + 1) % WEATHER_CYCLE.length]
      setWeatherSweep((n) => n + 1)
      return next
    })
  }, [])

  // Set weather directly (live weather in User mode, the sample moment in
  // Demo mode); the sweep plays only on a real change.
  const setWeatherMode = useCallback((next) => {
    setWeather((w) => {
      if (w === next) return w
      setWeatherSweep((n) => n + 1)
      return next
    })
  }, [])

  // Show prepared route options (same shape as GET /route) without a fetch.
  const showRoute = useCallback(
    (from, to, options) => dispatch({ type: 'route', from, to, options, chosen: null, source: 'sample', trace: [], panel: 'route' }),
    [],
  )
  const previewRoute = useCallback((chosen) => dispatch({ type: 'preview', chosen }), [])

  useEffect(() => {
    if (live) saveData({ timetable: state.timetable, events: state.events, classEdits: state.classEdits, unread: state.unread })
  }, [live, state.timetable, state.events, state.classEdits, state.unread])

  useEffect(() => {
    // The shared campus list isn't the student's own data.
    if (!live) ensureEvents()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ----- step sheet -----
  const stepData = useMemo(() => {
    if (!state.options) return null
    const option = state.chosen === 'covered' && state.options.covered ? state.options.covered : state.options.fastest
    if (!option) return null
    return buildSteps(option, state.from, state.to)
  }, [state.options, state.chosen, state.from, state.to])

  const tickStep = useCallback(() => {
    if (!stepData || state.stepIndex >= stepData.steps.length - 1) return
    dispatch({ type: 'tick', index: state.stepIndex + 1 })
  }, [stepData, state.stepIndex])

  const rewindStep = useCallback(() => {
    if (state.stepIndex <= 0) return
    dispatch({ type: 'tick', index: state.stepIndex - 1 })
  }, [state.stepIndex])

  const setStep = useCallback((index) => dispatch({ type: 'tick', index }), [])

  const { steps, path } = stepData ?? {}

  const altPath = useMemo(() => {
    const other = state.chosen === 'covered' ? state.options?.fastest : state.options?.covered
    return other ? buildSteps(other, state.from, state.to).path : null
  }, [state.options, state.chosen, state.from, state.to])

  return {
    ...state,
    weather,
    weatherSweep,
    cycleWeather,
    setWeatherMode,
    showRoute,
    previewRoute,
    steps,
    path,
    altPath,
    stepData,
    tickStep,
    rewindStep,
    setStep,
    chooseRoute,
    places,
    ensureEvents,
    runSnap,
    pickAlternative,
    sendTimetable,
    applyTimetable,
    classes,
    ...classActions,
    sendEvent,
    addEventPoster,
    locateMe,
    choosePlace,
    openPanel,
    runAsk,
    routeAsk,
    planFromTo,
    planToClass,
    traceChips,
    setNotice: (notice) => dispatch({ type: 'notice', notice }),
    setEventMini: (event) => dispatch({ type: 'eventMini', event }),
  }
}

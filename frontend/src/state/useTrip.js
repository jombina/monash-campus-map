import { useCallback, useEffect, useMemo, useRef, useState, useReducer } from 'react'
import { places } from '../data/places.js'
import { buildSteps } from './routeSteps.js'
import { initial, reducer, traceChips } from './tripState.js'
import { makeAskActions } from './actions/askActions.js'
import { makeRouteActions } from './actions/routeActions.js'
import { makeSnapActions } from './actions/snapActions.js'
import { makeTimetableActions } from './actions/timetableActions.js'
import { makeEventsActions } from './actions/eventsActions.js'
import { makeLocateActions } from './actions/locateActions.js'
// useTrip: holds state + reducer and wires in the action modules
// (src/state/actions/), which own the API calls and orchestration. Refs
// (weather, snapped position) let actions read live values without stale
// closures.

export { traceChips }

const WEATHER_CYCLE = ['Clear', 'Rain', 'Haze', 'Hot']

export function useTrip() {
  const [state, dispatch] = useReducer(reducer, initial)
  const [weather, setWeather] = useState('Clear')
  const [weatherSweep, setWeatherSweep] = useState(0)
  const undoRef = useRef(null)

  // Actions are rebuilt when weather or the snapped position changes, so
  // each call resolves with the values from the latest render (no stale
  // closures, no refs handed to the action factories).
  const { planRoute, chooseRoute, originFromSnap, planFromTo, planToClass } = useMemo(
    () => makeRouteActions(dispatch, weather, state.snapPosition),
    [weather, state.snapPosition],
  )
  const { runAsk, routeAsk } = useMemo(
    () => makeAskActions(dispatch, { planRoute, snapStart: state.snapPosition ? originFromSnap() : null }),
    [planRoute, originFromSnap, state.snapPosition],
  )
  const { runSnap, pickAlternative } = makeSnapActions(dispatch)
  const { sendTimetable, applyTimetable } = makeTimetableActions(dispatch)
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

  useEffect(() => {
    ensureEvents()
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
    undoRef.current = { index: state.stepIndex }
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

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { snap, snapFallback } from '../api/snapClient.js'
import { timetable, timetableFallback } from '../api/timetableClient.js'
import { ask, askFallback } from '../api/askClient.js'
import { route, routeFallback } from '../api/routeClient.js'
import { createEvent, listEvents, eventsFallback } from '../api/eventsClient.js'
import { findPlace, nearestPlace, places, CANTEEN } from '../data/places.js'
import { buildSteps, graphOption, straightLineOption, recommended } from './routeSteps.js'

const initial = {
  busy: null,
  // route state
  from: null,
  to: null,
  options: null, // { fastest, covered }
  chosen: null, // 'fastest' | 'covered'
  routeSource: null,
  stepIndex: 0,
  // snap
  snapPosition: null,
  snapAlternatives: [],
  // ask
  askAnswer: null,
  // timetable
  timetable: [],
  nextClass: null,
  // events
  events: [],
  eventMini: null,
  // shared
  trace: [],
  notice: null,
  runId: 0,
}

function reducer(state, action) {
  switch (action.type) {
    case 'busy':
      return { ...state, busy: action.busy, notice: null }
    case 'route':
      return {
        ...state,
        busy: null,
        from: action.from,
        to: action.to,
        options: action.options,
        chosen: action.chosen,
        routeSource: action.source,
        stepIndex: 0,
        trace: action.trace,
        notice: action.notice ?? null,
        runId: state.runId + 1,
      }
    case 'choose':
      return { ...state, chosen: action.chosen, stepIndex: 0, runId: state.runId + 1 }
    case 'tick':
      return { ...state, stepIndex: action.index }
    case 'snap':
      return {
        ...state,
        busy: null,
        snapPosition: action.position,
        snapAlternatives: action.alternatives,
        trace: action.trace,
        notice: action.notice ?? null,
        runId: state.runId + 1,
      }
    case 'ask':
      return {
        ...state,
        busy: null,
        askAnswer: action.answer,
        trace: action.trace,
        notice: action.notice ?? null,
        runId: state.runId + 1,
      }
    case 'timetable':
      return {
        ...state,
        busy: null,
        timetable: action.items,
        nextClass: action.nextClass,
        trace: action.trace,
        notice: action.notice ?? null,
        runId: state.runId + 1,
      }
    case 'events':
      return { ...state, busy: null, events: action.events, trace: action.trace, runId: state.runId + 1 }
    case 'eventMini':
      return { ...state, eventMini: action.event, runId: state.runId + 1 }
    case 'notice':
      return { ...state, notice: action.notice }
    case 'fail':
      return { ...state, busy: null, notice: action.notice ?? 'Offline mode: showing sample data.' }
    default:
      return state
  }
}

// Trace entries are backend-shaped ({step, model, tool, ms} or "tool" rows);
// label chips from them for the thinking UI.
export function traceChips(trace) {
  const out = []
  for (const t of trace ?? []) {
    if (t.step === 'heard') out.push('Heard')
    else if (t.tool === 'getWeather') out.push('Weather')
    else if (t.tool === 'planRoute' || t.step === 'route') out.push('Route')
    else if (t.tool === 'findPlace') out.push('Place')
    else if (t.step === 'chat') out.push('Thinking')
    else if (t.step === 'answer') out.push('Answer')
    else if (t.step === 'fallback') out.push('Offline')
  }
  return [...new Set(out)].slice(0, 4)
}

export function useTrip() {
  const [state, dispatch] = useReducer(reducer, initial)
  const [weather, setWeather] = useState('Clear')
  const [weatherSweep, setWeatherSweep] = useState(0)
  const undoRef = useRef(null)

  const cycleWeather = useCallback(() => {
    setWeather((w) => {
      const next = w === 'Clear' ? 'Rain' : w === 'Rain' ? 'Haze' : 'Clear'
      setWeatherSweep((n) => n + 1)
      return next
    })
  }, [])

  const ensureEvents = useCallback(async () => {
    dispatch({ type: 'busy', busy: 'events' })
    try {
      const res = await listEvents('7d')
      const evs = res.events?.length ? res.events : eventsFallback()
      dispatch({ type: 'events', events: evs, trace: res.trace ?? [] })
      return evs
    } catch {
      dispatch({ type: 'events', events: eventsFallback() })
      return null
    }
  }, [])

  useEffect(() => {
    ensureEvents()
  }, [ensureEvents])

  // ----- snap: photo -> position, alternatives tappable -----
  const runSnap = useCallback(async (photoFile) => {
    dispatch({ type: 'busy', busy: 'snap' })
    let res
    try {
      res = await snap(photoFile)
    } catch {
      res = snapFallback()
    }
    const pos = res.position
      ? { ...res.position, lng: res.position.lng ?? res.position.lon }
      : null
    if (!pos) {
      dispatch({ type: 'fail', notice: res.message ?? 'Could not place that photo — try a room door or landmark.' })
      return null
    }
    const alts = (res.candidates ?? []).slice(1, 3)
    dispatch({
      type: 'snap',
      position: pos,
      alternatives: alts,
      trace: res.trace ?? [],
    })
    return pos
  }, [])

  const pickAlternative = useCallback((alt) => {
    dispatch({ type: 'snap', position: alt, alternatives: [], trace: [] })
  }, [])

  // ----- timetable: photo/text -> classes; clarification round-trip -----
  const sendTimetable = useCallback(async (payload, draft) => {
    dispatch({ type: 'busy', busy: 'timetable' })
    try {
      return await timetable(payload)
    } catch {
      const fb = timetableFallback()
      return draft ? { ...fb, needsClarification: false, clarification: null, draft: null } : fb
    }
  }, [])

  const applyTimetable = useCallback((res) => {
    const items = (res.items ?? []).filter((i) => i.resolved)
    dispatch({
      type: 'timetable',
      items: items.length ? items : (res.items ?? []),
      nextClass: res.nextClass ?? items[0] ?? null,
      trace: res.trace ?? [],
      notice: items.length ? null : 'No classes with a room found yet.',
    })
    return items.length ? items : []
  }, [])

  // ----- events -----
  const sendEvent = useCallback(async (payload) => {
    dispatch({ type: 'busy', busy: 'event' })
    try {
      return await createEvent(payload)
    } catch {
      // prepared sample event keeps the pins usable offline
      const sample = eventsFallback()[0]
      return {
        items: [sample],
        unresolved: [],
        trace: [{ step: 'fallback', reason: 'backend-unreachable' }],
        needsClarification: false,
      }
    }
  }, [])

  // ----- ask -----
  const runAsk = useCallback(async ({ text, audio }) => {
    dispatch({ type: 'busy', busy: 'ask' })
    let res
    try {
      res = await ask({ text, audio })
    } catch {
      res = askFallback()
    }
    dispatch({ type: 'ask', answer: res, trace: res.trace ?? [] })
    return res
  }, [])

  // ----- routing -----
  const planRoute = useCallback(
    async (fromPlace, toPlace) => {
      if (!fromPlace || !toPlace) return null
      dispatch({ type: 'busy', busy: 'route' })
      let res = null
      let source = 'api'
      try {
        res = await route(fromPlace.id, toPlace.id)
      } catch {
        res = null
      }
      if (!res) {
        res = routeFallback(fromPlace.id, toPlace.id)
        source = 'sample'
      }
      if (!res) {
        res = { fastest: straightLineOption(fromPlace, toPlace), covered: null }
        source = 'straight-line'
      }
      if (typeof res.source === 'string' && res.source.includes('waypoint')) {
        res = { fastest: graphOption(res, fromPlace, toPlace), covered: null }
        source = 'waypoint-graph'
      }
      const options = { fastest: res.fastest, covered: res.covered ?? null }
      dispatch({
        type: 'route',
        from: fromPlace,
        to: toPlace,
        options,
        chosen: recommended(options, weather),
        source,
        trace: [],
        notice: source !== 'api' ? 'Backend offline — showing a sample route.' : null,
      })
      return res
    },
    [weather],
  )

  const chooseRoute = useCallback((chosen) => dispatch({ type: 'choose', chosen }), [])

  // The snapped position becomes the nearest routable place so the map and
  // /route both get real POI endpoints; the exact coordinates are kept too.
  const snapRef = useRef(null)
  useEffect(() => {
    snapRef.current = state.snapPosition
  }, [state.snapPosition])
  const originFromSnap = useCallback(() => {
    const p = snapRef.current
    if (!p) return CANTEEN
    const near = nearestPlace(p.lat, p.lng)
    return {
      ...near,
      name: p.description ?? near.name,
      sub: `Level ${p.level ?? near.level ?? 1}`,
      lat: p.lat,
      lng: p.lng,
      level: p.level ?? near.level,
    }
  }, [])

  const planFromTo = useCallback(
    async (fromInput, toInput) => {
      const from = fromInput ?? originFromSnap()
      const to = typeof toInput === 'string' ? findPlace(toInput) : toInput
      if (!from || !to) return { ok: false, missing: { from: !from, to: !to } }
      await planRoute(from, to)
      return { ok: true, from, to }
    },
    [planRoute, originFromSnap],
  )

  // Route to a class from This week / next-class tap: resolve its room to a
  // mapped place when possible (real /route), else its coordinates.
  const planToClass = useCallback(
    async (cls) => {
      if (!cls) return null
      const dest =
        findPlace(cls.room) ??
        (cls.lat
          ? {
              ...nearestPlace(cls.lat, cls.lng),
              name: cls.room,
              sub: `${cls.building ?? ''} · Level ${cls.level ?? '?'}`,
              lat: cls.lat,
              lng: cls.lng,
              level: cls.level,
              building: cls.building,
            }
          : null)
      if (!dest) return null
      return planRoute(originFromSnap(), dest)
    },
    [planRoute, originFromSnap],
  )

  const planToEvent = useCallback(
    async (ev) => {
      if (!ev?.lat) return null
      const dest = {
        ...nearestPlace(ev.lat, ev.lng),
        name: ev.eventName,
        sub: `${ev.venue} · ${ev.building ?? ''}`,
        lat: ev.lat,
        lng: ev.lng,
        level: ev.level ?? 1,
        building: ev.building,
      }
      return planRoute(originFromSnap(), dest)
    },
    [planRoute, originFromSnap],
  )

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

  return {
    ...state,
    weather,
    weatherSweep,
    cycleWeather,
    steps,
    path,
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
    runAsk,
    planFromTo,
    planToClass,
    planToEvent,
    traceChips,
    setNotice: (notice) => dispatch({ type: 'notice', notice }),
    setEventMini: (event) => dispatch({ type: 'eventMini', event }),
  }
}

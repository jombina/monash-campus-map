import { useCallback, useReducer } from 'react'
import { snap } from '../api/snapClient.js'
import { ask } from '../api/askClient.js'
import { loadRooms } from '../data/loadRooms.js'
import { findRoom } from '../search/findRoom.js'
import sampleSnap from '../data/sampleSnap.json'
import nextClass from '../data/nextClass.json'

const initial = { busy: null, mode: null, stops: [], routes: [], plan: [], trace: [], focusStopId: null, runId: 0 }

function reducer(state, action) {
  switch (action.type) {
    case 'start':
      return { ...state, busy: action.mode }
    case 'snapDone':
      return { ...initial, mode: 'snap', ...pick(action.res), focusStopId: action.res.stops.at(-1)?.id ?? null, runId: state.runId + 1 }
    case 'askDone':
      return { ...initial, mode: 'ask', ...pick(action.res), plan: action.res.plan, focusStopId: action.res.plan.at(-1)?.stopId ?? null, runId: state.runId + 1 }
    case 'roomDone':
      return { ...initial, mode: 'room', ...pick(action.res), focusStopId: action.res.stops.at(-1).id, runId: state.runId + 1 }
    case 'fail':
      return { ...state, busy: null }
    default:
      return state
  }
}

const pick = (res) => ({ stops: res.stops ?? [], routes: res.routes ?? [], trace: res.trace ?? [] })

export function useTrip() {
  const [state, dispatch] = useReducer(reducer, initial)

  const run = useCallback(async (mode, call, doneType) => {
    dispatch({ type: 'start', mode })
    try {
      dispatch({ type: doneType, res: await call() })
    } catch {
      dispatch({ type: 'fail' })
    }
  }, [])

  const runSnap = useCallback(() => run('snap', snap, 'snapDone'), [run])
  const runAsk = useCallback(() => run('ask', ask, 'askDone'), [run])

  const runRoom = useCallback(async (text) => {
    const started = performance.now()
    const room = findRoom(await loadRooms(), text)
    if (!room) return false
    const here = sampleSnap.stops[0]
    // Straight line until the real /snap route replaces it.
    const routes = [{ from: here.id, to: room.id, minutes: null, path: [[here.lat, here.lng], [room.lat, room.lng]] }]
    const trace = [{ step: `Found ${room.name} in ${room.building} Level ${room.level}`, model: null, tool: 'room_lookup', ms: Math.round(performance.now() - started) }]
    dispatch({ type: 'roomDone', res: { stops: [here, room], routes, trace } })
    return true
  }, [])

  const usedMinutes = state.plan.reduce((sum, p) => sum + p.minutes, 0)
  const bufferMinutes = nextClass.freeMinutes - usedMinutes
  const focusStop = state.stops.find((s) => s.id === state.focusStopId) ?? null

  return { ...state, nextClass, bufferMinutes, focusStop, runSnap, runAsk, runRoom }
}

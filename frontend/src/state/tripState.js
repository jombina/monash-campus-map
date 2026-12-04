// Trip state: initial state + reducer ONLY. API calls and orchestration live
// in src/state/actions/; useTrip.js wires the two together.

export const initial = {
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

export function reducer(state, action) {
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
        notice: null,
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
        from: action.from ?? state.from,
        to: action.to ?? state.to,
        options: action.options ?? state.options,
        chosen: action.chosen ?? state.chosen,
        routeSource: action.source ?? state.routeSource,
        stepIndex: 0,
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
      return { ...state, busy: null, notice: action.notice ?? null }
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
  }
  return [...new Set(out)].slice(0, 4)
}

// Trip state: initial state + reducer ONLY. API calls and orchestration live
// in src/state/actions/; useTrip.js wires the two together.

export const initial = {
  busy: null,
  // Exactly one panel is open at a time (null | 'upcoming' | 'snap' | 'ask'
  // | 'route' | 'steps' | 'start' | 'search' | 'locate' | 'tips'); opening one panel
  // replaces the previous — the rule lives here, not in components.
  panel: null,
  // route state
  from: null,
  to: null,
  options: null, // { fastest, covered }
  ends: null, // { fastest: { from, to }, covered: { from, to } }: each option's endpoints
  asked: null, // { from, to } as requested, before the weather picks an entrance
  chosen: null, // 'fastest' | 'covered'
  walking: false, // a card was tapped; 'preview' alone never starts a walk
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
  // the student's own changes, by class key (classes.js); they win over a scan
  classEdits: {},
  // rows a scan read but could not schedule (no day or time)
  unread: [],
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
    case 'panel':
      return { ...state, panel: action.panel, runId: state.panel === action.panel ? state.runId : state.runId + 1 }
    // A timed close (the Upcoming flash) must not shut a panel the user
    // opened since, e.g. Compare routes after tapping a class.
    case 'closePanel':
      return state.panel === action.panel ? { ...state, panel: null, runId: state.runId + 1 } : state
    case 'busy':
      return { ...state, busy: action.busy, notice: null }
    case 'choose':
      // Steps replace the compare panel once the user picks a card.
      return { ...state, chosen: action.chosen, walking: true, stepIndex: 0, panel: null, runId: state.runId + 1 }
    case 'route': {
      const s = { ...state,
        busy: null,
        from: action.from,
        to: action.to,
        options: action.options,
        ends: action.ends ?? null,
        asked: action.asked ?? null,
        walking: false,
        chosen: action.chosen,
        routeSource: action.source,
        stepIndex: 0,
        trace: action.trace,
        notice: null,
        // An open event card would cover the new route the map fits to.
        eventMini: null,
        runId: state.runId + 1 }
      // Route compare is a panel; steps only start after a card is chosen.
      if (action.panel === false) return s
      return { ...s, panel: action.panel ?? 'route' }
    }
    // Highlight one option on the map without starting steps (sample moment).
    case 'preview':
      return state.chosen === action.chosen ? state : { ...state, chosen: action.chosen, runId: state.runId + 1 }
    case 'tick':
      return { ...state, stepIndex: action.index }
    // Navigation over ("Done" on the arrival card): clear the trip so the map
    // returns to the campus overview, keeping the student's own data.
    case 'reset':
      return {
        ...initial,
        timetable: state.timetable,
        classEdits: state.classEdits,
        unread: state.unread,
        events: state.events,
        nextClass: state.nextClass,
        runId: state.runId + 1,
      }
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
    case 'locate':
      return { ...state, busy: null, focusPin: null, snapPosition: action.position, snapAlternatives: [], runId: state.runId + 1, panel: null, notice: action.notice ?? null }
    case 'askReply':
      return { ...state, busy: null, askAnswer: action.answer, trace: action.trace }
    case 'timetable':
      return {
        ...state,
        busy: null,
        timetable: action.items,
        unread: action.unread ?? [],
        nextClass: action.nextClass,
        trace: action.trace,
        notice: action.notice ?? null,
        runId: state.runId + 1,
      }
    case 'classEdit':
      return { ...state, classEdits: { ...state.classEdits, [action.key]: { ...state.classEdits[action.key], ...action.patch } }, runId: state.runId + 1 }
    case 'unreadDone':
      return { ...state, unread: state.unread.filter((_, i) => i !== action.index) }
    case 'events':
      return { ...state, busy: null, events: action.events, trace: action.trace, runId: state.runId + 1 }
    case 'addEvents': {
      const key = (e) => `${e.eventName}|${e.date}|${e.time}`
      const seen = new Set(action.events.map(key))
      return { ...state, busy: null, events: [...state.events.filter((e) => !seen.has(key(e))), ...action.events], runId: state.runId + 1 }
    }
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

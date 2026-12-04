import { timetable, timetableFallback } from '../../api/timetableClient.js'

// Timetable: photo/text -> classes, plus the clarification round-trip and
// applying the result to the trip state.

export function makeTimetableActions(dispatch) {
  const sendTimetable = async (payload, draft) => {
    dispatch({ type: 'busy', busy: 'timetable' })
    try {
      return await timetable(payload)
    } catch {
      const fb = timetableFallback()
      return draft ? { ...fb, needsClarification: false, clarification: null, draft: null } : fb
    }
  }

  const applyTimetable = (res) => {
    const items = (res.items ?? []).filter((i) => i.resolved)
    dispatch({
      type: 'timetable',
      items: items.length ? items : (res.items ?? []),
      nextClass: res.nextClass ?? items[0] ?? null,
      trace: res.trace ?? [],
      notice: items.length ? null : 'No classes with a room found yet.',
    })
    return items.length ? items : []
  }

  return { sendTimetable, applyTimetable }
}

import { timetable, timetableFallback } from '../../api/timetableClient.js'

// Timetable: photo/text -> classes, plus the clarification round-trip and
// applying the result to the trip state.

const UNREADABLE = "Couldn't read that. Paste lines like: FIT1045 Lecture 6307 Monday 09:00-11:00"

// live (User mode): the prepared sample week is never shown as the student's
// own, so an unreadable input resolves to null and keeps what they had.
export function makeTimetableActions(dispatch, live) {
  const sendTimetable = async (payload, draft) => {
    dispatch({ type: 'busy', busy: 'timetable' })
    try {
      const res = await timetable(payload)
      return live && (res.fallback || !res.items?.length) ? unreadable() : res
    } catch {
      if (live) return unreadable()
      const fb = timetableFallback()
      return draft ? { ...fb, needsClarification: false, clarification: null, draft: null } : fb
    }
  }

  const unreadable = () => {
    dispatch({ type: 'fail', notice: UNREADABLE })
    return null
  }

  const applyTimetable = (res) => {
    const items = (res.items ?? []).filter((i) => i.resolved)
    dispatch({
      type: 'timetable',
      items: items.length ? items : (res.items ?? []),
      nextClass: res.nextClass ?? items[0] ?? null,
      trace: res.trace ?? [],
      notice: items.length ? (live ? addedNotice(items.length) : null) : 'No classes with a room found yet.',
    })
    return items.length ? items : []
  }

  return { sendTimetable, applyTimetable }
}

const addedNotice = (n) => `${n} ${n === 1 ? 'class' : 'classes'} added`

import { timetable } from '../../api/timetableClient.js'
import { preparedTimetable } from '../../data/fallbacks.js'
import { isSampleImage } from '../../prepared/match.js'
import { failureMessage } from '../failure.js'

// Timetable: photo/text -> classes, plus the clarification round-trip and
// applying the result to the trip state.

const UNREADABLE = "Couldn't read that. Paste lines like: FIT1045 Lecture 6307 Monday 09:00-11:00"

// A failed or unreadable read resolves to null and keeps what they had.
export function makeTimetableActions(dispatch, live) {
  const sendTimetable = async (payload) => {
    dispatch({ type: 'busy', busy: 'timetable' })
    let res
    try {
      res = await timetable(payload)
    } catch {
      if (!live && (await isSampleImage(payload.photo))) return preparedTimetable()
      res = { ok: false }
    }
    if (res.ok === false) return fail(failureMessage(res))
    return live && !res.items?.length ? fail(UNREADABLE) : res
  }

  const fail = (notice) => {
    dispatch({ type: 'fail', notice })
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

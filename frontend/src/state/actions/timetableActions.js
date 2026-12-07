import { timetable } from '../../api/timetableClient.js'
import { preparedTimetable } from '../../data/fallbacks.js'
import { isSampleImage } from '../../prepared/match.js'
import { failureMessage } from '../failure.js'
import { withKeys } from '../classes.js'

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
      res = { ok: false }
    }
    if (!live && res.ok === false && (await isSampleImage(payload.photo))) return preparedTimetable()
    if (res.ok === false) return fail(failureMessage(res))
    return live && !res.items?.length && !res.unread?.length ? fail(UNREADABLE) : res
  }

  const fail = (notice) => {
    dispatch({ type: 'fail', notice })
    return null
  }

  // Every readable class is kept; one without a matched room is flagged
  // needsPlace so the student can set it, never dropped.
  const applyTimetable = (res) => {
    const items = withKeys(res.items ?? [])
    dispatch({
      type: 'timetable',
      items,
      unread: res.unread ?? [],
      nextClass: res.nextClass ?? items.find((i) => !i.needsPlace) ?? null,
      trace: res.trace ?? [],
      notice: live && items.length ? addedNotice(items.length) : null,
    })
    return items
  }

  return { sendTimetable, applyTimetable }
}

const addedNotice = (n) => `${n} ${n === 1 ? 'class' : 'classes'} added`

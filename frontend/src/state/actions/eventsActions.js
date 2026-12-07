import { createEvent, listEvents, eventsFallback } from '../../api/eventsClient.js'
import { preparedPoster } from '../../data/fallbacks.js'
import { isSample } from '../../prepared/match.js'
import { failureMessage, UNREACHABLE } from '../failure.js'
import { routedEvent } from '../posterEvents.js'

// Events: campus events list + add-an-event from a poster.

const NO_POSTER = "Couldn't read that poster. Try a clearer photo."

export function makeEventsActions(dispatch, live) {
  const ensureEvents = async () => {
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
  }

  // Only the Snap sample poster has a prepared answer (Judge mode, no
  // server); any other failure is reported as one.
  const sendEvent = async (payload) => {
    dispatch({ type: 'busy', busy: 'event' })
    let res
    try {
      res = await createEvent(payload)
      // The backend still marks its sample event with fallback: true.
      if (res.fallback) res = { ok: false, message: NO_POSTER }
    } catch {
      res = { ok: false, message: UNREACHABLE }
    }
    if (!live && res.ok === false && (await isSample('event', payload.photo))) return preparedPoster()
    return res
  }

  // Poster photo -> placed events added to the map, tagged as the user's
  // own so they stay listed once past; resolves the one to walk to from `here`.
  const addEventPoster = async (photo, here) => {
    const res = await sendEvent({ photo })
    const placed = (res.items ?? []).filter((e) => e.lat).map((e) => ({ ...e, added: true }))
    if (res.ok === false || !placed.length) {
      dispatch({ type: 'fail', notice: res.ok === false ? failureMessage(res) : NO_POSTER })
      return null
    }
    dispatch({ type: 'addEvents', events: placed })
    return routedEvent(placed, here)
  }

  return { ensureEvents, sendEvent, addEventPoster }
}

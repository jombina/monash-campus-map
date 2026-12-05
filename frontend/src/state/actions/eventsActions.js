import { createEvent, listEvents, eventsFallback } from '../../api/eventsClient.js'
import { failureMessage, UNREACHABLE } from '../failure.js'

// Events: campus events list + add-an-event from a poster.

const NO_POSTER = "Couldn't read that poster. Try a clearer photo."

export function makeEventsActions(dispatch) {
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

  // A poster has no prepared answer: any failure is reported as one.
  const sendEvent = async (payload) => {
    dispatch({ type: 'busy', busy: 'event' })
    try {
      const res = await createEvent(payload)
      // The backend still marks its sample event with fallback: true.
      return res.fallback ? { ok: false, message: NO_POSTER } : res
    } catch {
      return { ok: false, message: UNREACHABLE }
    }
  }

  // Poster photo -> placed events added to the map; resolves the first one.
  const addEventPoster = async (photo) => {
    const res = await sendEvent({ photo })
    const placed = (res.items ?? []).filter((e) => e.lat)
    if (res.ok === false || !placed.length) {
      dispatch({ type: 'fail', notice: res.ok === false ? failureMessage(res) : NO_POSTER })
      return null
    }
    dispatch({ type: 'addEvents', events: placed })
    return placed[0]
  }

  return { ensureEvents, sendEvent, addEventPoster }
}

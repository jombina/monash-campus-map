import { createEvent, listEvents, eventsFallback } from '../../api/eventsClient.js'

// Events: campus events list + add-an-event with a prepared sample fallback.

const NO_POSTER = "Couldn't read that poster. Try a clearer photo."

// live (User mode) never receives the prepared sample event.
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

  const sendEvent = async (payload) => {
    dispatch({ type: 'busy', busy: 'event' })
    try {
      const res = await createEvent(payload)
      return live && res.fallback ? { items: [] } : res
    } catch {
      if (live) return { items: [] }
      // prepared sample event keeps the pins usable offline
      const sample = eventsFallback()[0]
      return {
        items: [sample],
        unresolved: [],
        trace: [{ step: 'fallback', reason: 'backend-unreachable' }],
        needsClarification: false,
      }
    }
  }

  // Poster photo -> placed events added to the map; resolves the first one.
  const addEventPoster = async (photo) => {
    const res = await sendEvent({ photo })
    const placed = (res.items ?? []).filter((e) => e.lat)
    if (!placed.length) {
      dispatch({ type: 'fail', notice: NO_POSTER })
      return null
    }
    dispatch({ type: 'addEvents', events: placed })
    return placed[0]
  }

  return { ensureEvents, sendEvent, addEventPoster }
}

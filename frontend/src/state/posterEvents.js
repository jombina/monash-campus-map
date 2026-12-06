// Pure: which of a poster's placed events to walk to. The first one not
// where you already stand (a poster often lists your current building).
const NEAR_M = 20
const metres = (a, b) => Math.hypot((a.lat - b.lat) * 111320, (a.lng - b.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180))

export function routedEvent(events, here) {
  if (!here?.lat) return events[0] ?? null
  return events.find((e) => metres(e, here) > NEAR_M) ?? events[0] ?? null
}

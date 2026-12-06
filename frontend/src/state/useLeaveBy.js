import { useEffect, useState } from 'react'
import { route } from '../api/routeClient.js'
import { fetchCoveredMinutes, nextClassDestination, walkKey } from './actions/leaveByActions.js'

// Covered walk minutes for the next upcoming class from the user's real
// origin (trip From, snapped or located position). Keyed on origin,
// destination and the Library entrance the weather picks, so a snap or a
// weather change re-times the card. Live mode only; the route call and its
// cache live in actions/leaveByActions.js.
export function useLeaveBy({ enabled, upcoming, fromId, weather }) {
  const next = upcoming?.find((it) => it.kind === 'class') ?? null
  const destId = next ? nextClassDestination(next) : null
  const key = destId != null && fromId ? walkKey(fromId, destId, weather) : null
  const [byKey, setByKey] = useState(() => new Map())

  // The upcoming list is rebuilt every render, so the effect keys on the
  // string key, not on row identity.
  useEffect(() => {
    if (!enabled || !next || key == null || byKey.has(key)) return undefined
    let alive = true
    fetchCoveredMinutes(next, fromId, weather, route).then((res) => {
      if (alive) setByKey((prev) => new Map(prev).set(key, res))
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, key])

  return key != null && byKey.has(key) ? byKey.get(key) : null
}

import { useEffect, useRef, useState } from 'react'
import { fetchCoveredMinutes, nextClassDestination } from './actions/leaveByActions.js'

// Covered walk minutes for the next upcoming class: fetches once per
// destination (and once more when the user's snapped origin changes), then
// holds the answer for the rest of the session. Live mode only — Demo mode
// never calls live services. The route call and its cache live in
// actions/leaveByActions.js; components read the number, never fetch.
export function useLeaveBy({ enabled, upcoming, snapPosition }) {
  const next = upcoming?.find((it) => it.kind === 'class') ?? null
  const destId = next ? nextClassDestination(next) : null
  // Minutes per destination: switching classes (or clearing them) restores
  // the cached value for the new one without another fetch.
  const [byDest, setByDest] = useState(() => new Map())
  const minutes = destId != null && byDest.has(destId) ? byDest.get(destId) : null

  // The upcoming list is rebuilt every render, so the effect keys on the
  // destination id and snapped origin, not on row identity.
  const last = useRef({ key: null, origin: undefined })
  useEffect(() => {
    if (!enabled || !next || destId == null) return undefined
    const origin = snapPosition?.lat
    if (last.current.key === destId && last.current.origin === origin) return undefined
    last.current = { key: destId, origin }
    let alive = true
    fetchCoveredMinutes(next, snapPosition).then((res) => {
      if (!alive || res == null || byDest.get(destId) === res) return
      setByDest((prev) => new Map(prev).set(destId, res))
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, destId, snapPosition, byDest])

  return next ? minutes : null
}

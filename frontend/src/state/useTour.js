import { useCallback, useEffect, useState } from 'react'
import { TOUR_STEPS, nextIndex } from './tour.js'
import { readLocal, writeLocal } from '../device/storage.js'

const SEEN_KEY = 'naung.tourSeen'
const START_DELAY_MS = 1400

// Tour state: shown once per device (after the landing settles), can be
// reopened any time. index null = closed.
export function useTour(enabled) {
  const [index, setIndex] = useState(null)

  useEffect(() => {
    if (!enabled || readLocal(SEEN_KEY)) return undefined
    const t = setTimeout(() => setIndex(0), START_DELAY_MS)
    return () => clearTimeout(t)
  }, [enabled])

  const close = useCallback(() => {
    writeLocal(SEEN_KEY, '1')
    setIndex(null)
  }, [])
  const next = useCallback(() => {
    setIndex((i) => {
      const n = i == null ? null : nextIndex(i)
      if (n == null) writeLocal(SEEN_KEY, '1')
      return n
    })
  }, [])
  const reopen = useCallback(() => setIndex(0), [])

  return { step: index == null ? null : TOUR_STEPS[index], index, total: TOUR_STEPS.length, next, skip: close, reopen }
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { TOUR_STEPS, SUCCESS_MS, advanceDelay, nextIndex } from './tour.js'
import { readLocal, writeLocal } from '../device/storage.js'

const SEEN_KEY = 'naung.tourSeen'
const START_DELAY_MS = 1400

// Tour state: shown once per device (after the landing settles), can be
// reopened any time. index null = closed. signal(event) moves a hint on when
// the judge does its action: a short success state, then the next hint.
export function useTour(enabled) {
  const [index, setIndex] = useState(null)
  const [done, setDone] = useState(false)
  const timers = useRef([])

  const clearTimers = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }

  useEffect(() => {
    if (!enabled || readLocal(SEEN_KEY)) return undefined
    const t = setTimeout(() => setIndex(0), START_DELAY_MS)
    return () => clearTimeout(t)
  }, [enabled])

  useEffect(() => clearTimers, [])

  const close = useCallback(() => {
    clearTimers()
    writeLocal(SEEN_KEY, '1')
    setDone(false)
    setIndex(null)
  }, [])
  const next = useCallback(() => {
    clearTimers()
    setDone(false)
    setIndex((i) => {
      const n = i == null ? null : nextIndex(i)
      if (n == null) writeLocal(SEEN_KEY, '1')
      return n
    })
  }, [])
  const reopen = useCallback(() => {
    clearTimers()
    setDone(false)
    setIndex(0)
  }, [])

  const step = index == null ? null : TOUR_STEPS[index]
  const signal = useCallback(
    (event) => {
      const wait = advanceDelay(step, event)
      // One action per hint: ignore repeats while the success plays.
      if (wait == null || done || timers.current.length) return
      timers.current.push(
        setTimeout(() => {
          setDone(true)
          timers.current.push(setTimeout(next, SUCCESS_MS))
        }, wait),
      )
    },
    [step, done, next],
  )

  return { step, index, total: TOUR_STEPS.length, done, next, skip: close, reopen, signal }
}

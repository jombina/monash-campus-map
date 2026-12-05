import { useCallback, useEffect, useRef, useState } from 'react'
import { SUCCESS_MS, advanceDelay, nextIndex, visibleStep } from './tour.js'
import { readLocal, writeLocal } from '../device/storage.js'

const START_DELAY_MS = 1400

// Tour state: shown once per device (after the landing settles), can be
// reopened any time. index null = closed. signal(event) moves a hint on when
// the user does its action: a short success state, then the next hint.
// `tour` is DEMO_TOUR or USER_TOUR; onShow and onSkip get the 1-based step.
export function useTour(tour, { panel = null, onShow, onSkip } = {}) {
  const { steps, seenKey } = tour
  const [index, setIndex] = useState(null)
  const [done, setDone] = useState(false)
  const timers = useRef([])

  const clearTimers = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }

  useEffect(() => {
    if (readLocal(seenKey)) return undefined
    const t = setTimeout(() => setIndex(0), START_DELAY_MS)
    return () => clearTimeout(t)
  }, [seenKey])

  useEffect(() => clearTimers, [])

  const close = useCallback(() => {
    clearTimers()
    writeLocal(seenKey, '1')
    setDone(false)
    setIndex(null)
  }, [seenKey])
  const next = useCallback(() => {
    clearTimers()
    setDone(false)
    setIndex((i) => {
      const n = i == null ? null : nextIndex(i, steps.length)
      if (n == null) writeLocal(seenKey, '1')
      return n
    })
  }, [steps, seenKey])
  const reopen = useCallback(() => {
    clearTimers()
    setDone(false)
    setIndex(0)
  }, [])

  const step = index == null ? null : steps[index]
  const shown = visibleStep(step, panel)

  // Report each hint once per run, when it is first on screen.
  const reported = useRef(null)
  useEffect(() => {
    if (index == null) reported.current = null
    else if (shown && reported.current !== index) {
      reported.current = index
      onShow?.(index + 1)
    }
  }, [index, shown, onShow])

  const skip = useCallback(() => {
    if (index != null) onSkip?.(index + 1)
    close()
  }, [index, onSkip, close])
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

  return { step: shown, index, total: steps.length, done, next, skip, reopen, signal }
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { guideSteps } from './guides.js'
import { applyScreen } from './guideScreens.js'

const asList = (target) => (Array.isArray(target) ? target : [target])
const present = (target) => asList(target).some((s) => document.querySelector(s))

// Runs one walkthrough at a time: { id, index } or null. Entering a step shows
// its screen only when the control is not already there; tapping the control
// moves on, as does Next. Past the last step the guide closes.
export function useGuide({ screens, acts, onStart }) {
  const [run, setRun] = useState(null)
  const steps = run ? guideSteps(run.id) : []
  const step = run ? steps[run.index] ?? null : null
  const screensRef = useRef(screens)
  const actsRef = useRef(acts)
  useEffect(() => {
    screensRef.current = screens
    actsRef.current = acts
  })

  const start = useCallback(
    (id) => {
      onStart?.(id)
      setRun({ id, index: 0 })
    },
    [onStart],
  )
  const skip = useCallback(() => setRun(null), [])
  const advance = useCallback(() => {
    setRun((r) => (r && r.index + 1 < guideSteps(r.id).length ? { ...r, index: r.index + 1 } : null))
  }, [])
  // The Next button does what tapping the control would have done.
  const next = useCallback(() => {
    if (step?.act) actsRef.current?.[step.act]?.()
    advance()
  }, [step, advance])

  useEffect(() => {
    if (!step) return undefined
    const t = setTimeout(() => {
      if (!present(step.target)) applyScreen(step.screen, screensRef.current)
    }, 60)
    return () => clearTimeout(t)
  }, [step])

  useEffect(() => {
    if (!step) return undefined
    const onTap = (e) => {
      if (step.tap !== false && asList(step.target).some((s) => e.target.closest?.(s))) setTimeout(advance, 0)
    }
    document.addEventListener('click', onTap, true)
    return () => document.removeEventListener('click', onTap, true)
  }, [step, advance])

  return { active: !!step, step, id: run?.id ?? null, index: run?.index ?? 0, total: steps.length, start, next, skip }
}

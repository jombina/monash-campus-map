import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { cardPlacement } from '../state/tour.js'
import { press } from './motion/presets.js'

const RING_PAD = 6
const MEASURE_MS = 250
const cardSpring = { type: 'spring', duration: 0.4, bounce: 0.25 }

// Rect of the tour target, re-measured while the step is open (sheets and
// the map move under it).
function useTargetRect(selector) {
  const [rect, setRect] = useState(null)
  useEffect(() => {
    if (!selector) return undefined
    const measure = () => {
      const r = document.querySelector(selector)?.getBoundingClientRect()
      setRect(r && r.width ? { top: r.top, left: r.left, width: r.width, height: r.height, bottom: r.bottom } : null)
    }
    measure()
    const t = setInterval(measure, MEASURE_MS)
    window.addEventListener('resize', measure)
    return () => {
      clearInterval(t)
      window.removeEventListener('resize', measure)
    }
  }, [selector])
  return rect
}

// Bottom edge of the top bar, where top-docked cards start.
function useBarBottom(active) {
  const [bottom, setBottom] = useState(72)
  useEffect(() => {
    if (!active) return undefined
    const measure = () => setBottom(Math.round(document.querySelector('header')?.getBoundingClientRect().bottom ?? 72))
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [active])
  return bottom
}

// One small hint card with Next and Skip, docked above the bottom overlays
// (bottomInset) or under the top bar per step, plus a pulsing ring on its
// target. Reports its box so the map can keep the route clear of it.
export default function TourCard({ step, index, total, onNext, onSkip, bottomInset, onHeight }) {
  const rect = useTargetRect(step?.target)
  const reduce = useReducedMotion()
  const barBottom = useBarBottom(!!step)
  const place = cardPlacement(step?.dock, barBottom, bottomInset)
  const last = index === total - 1
  const cardRef = useRef(null)
  useEffect(() => {
    if (!step) {
      onHeight?.(null)
      return undefined
    }
    const el = cardRef.current
    if (!el) return undefined
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect()
      onHeight?.({ top: r.top, bottom: r.bottom, height: r.height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [step, onHeight])

  return (
    <AnimatePresence>
      {step && (
        <div key="tour" className="fixed inset-0 z-40 pointer-events-none">
          {rect && (
            <motion.div
              aria-hidden="true"
              className="tour-ring absolute"
              style={{ top: rect.top - RING_PAD, left: rect.left - RING_PAD, width: rect.width + RING_PAD * 2, height: rect.height + RING_PAD * 2 }}
              initial={{ opacity: 0 }}
              animate={reduce ? { opacity: 1 } : { opacity: [0.9, 0.35, 0.9], scale: [1, 1.04, 1] }}
              transition={reduce ? { duration: 0.2 } : { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
          <div ref={cardRef} className="absolute inset-x-0 mx-auto w-full max-w-[390px] px-gutter-lg" style={place}>
            <motion.section
              key={step.id}
              role="dialog"
              aria-label="Tip"
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12 }}
              transition={cardSpring}
              className="tour-card pointer-events-auto px-gutter-md pt-gutter-sm pb-gutter-xs flex flex-col gap-gutter-xs"
            >
              <p className="text-label-md font-semibold text-ink">{step.text}</p>
              <div className="flex items-center gap-gutter-sm">
                <span className="text-sheet-secondary text-ink-2 tabular-nums flex-1">{index + 1} / {total}</span>
                {!last && (
                  <motion.button {...press} type="button" onClick={onSkip} className="min-h-[var(--spacing-touch)] min-w-[var(--spacing-touch)] px-gutter-md rounded-[var(--radius-ctl)] text-label-md font-semibold text-ink-2">
                    Skip
                  </motion.button>
                )}
                <motion.button {...press} type="button" onClick={onNext} className="tour-next min-h-[var(--spacing-touch)] min-w-[var(--spacing-touch)] px-gutter-lg rounded-[var(--radius-ctl)] text-label-md font-semibold">
                  {last ? 'Done' : 'Next'}
                </motion.button>
              </div>
            </motion.section>
          </div>
        </div>
      )}
    </AnimatePresence>
  )
}

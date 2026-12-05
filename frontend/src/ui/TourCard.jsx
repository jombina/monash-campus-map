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

// The next-up row under the top bar, which top-docked cards cover; falls
// back to just under the bar when the row is hidden (classes list open).
function useHudRow(active) {
  const [row, setRow] = useState({ top: 80, height: 0 })
  useEffect(() => {
    if (!active) return undefined
    const measure = () => {
      const r = document.querySelector('[data-hud-row]')?.getBoundingClientRect()
      const bar = document.querySelector('header')?.getBoundingClientRect()
      const next = r?.height ? { top: Math.round(r.top), height: Math.round(r.height) } : { top: Math.round((bar?.bottom ?? 72) + 8), height: 0 }
      setRow((p) => (p.top === next.top && p.height === next.height ? p : next))
    }
    measure()
    const t = setInterval(measure, 300)
    window.addEventListener('resize', measure)
    return () => {
      clearInterval(t)
      window.removeEventListener('resize', measure)
    }
  }, [active])
  return row
}

// One small hint card with Next and Skip, docked above the bottom overlays
// (bottomInset) or under the top bar per step, plus a pulsing ring on its
// target. Reports its box so the map can keep the route clear of it.
export default function TourCard({ step, index, total, done, onNext, onSkip, bottomInset, onHeight }) {
  const rect = useTargetRect(step?.target)
  const reduce = useReducedMotion()
  const row = useHudRow(!!step)
  const place = cardPlacement(step?.dock, row, bottomInset)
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
              key={done ? 'done' : 'pulse'}
              aria-hidden="true"
              className={`tour-ring absolute flex items-start justify-end ${done ? 'tour-ring-done' : ''}`}
              style={{ top: rect.top - RING_PAD, left: rect.left - RING_PAD, width: rect.width + RING_PAD * 2, height: rect.height + RING_PAD * 2 }}
              initial={{ opacity: 0 }}
              animate={reduce || done ? { opacity: 1 } : { opacity: [0.9, 0.35, 0.9], scale: [1, 1.04, 1] }}
              transition={reduce || done ? { duration: 0.15 } : { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
            >
              {done && (
                <motion.span
                  className="tour-tick icon"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 18 }}
                >
                  check
                </motion.span>
              )}
            </motion.div>
          )}
          <div ref={cardRef} className="absolute inset-x-0 mx-auto w-full max-w-[390px] px-gutter-lg flex flex-col" style={place}>
            <AnimatePresence mode="wait" initial={false}>
            <motion.section
              key={step.id}
              role="dialog"
              aria-label="Tip"
              initial={{ opacity: 0, x: 28, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -28 }}
              transition={cardSpring}
              className="tour-card flex-1 pointer-events-auto px-gutter-md pt-gutter-sm pb-gutter-xs flex flex-col justify-between gap-gutter-xs"
            >
              <p className="text-label-md font-semibold text-ink">{step.text}</p>
              <div className="flex items-center gap-gutter-sm">
                <span className="flex-1 flex items-center gap-[6px]" aria-label={`Tip ${index + 1} of ${total}`}>
                  {Array.from({ length: total }, (_, i) => (
                    <motion.span key={i} className={`tour-dot ${i === index ? 'tour-dot-on' : ''}`} layout transition={cardSpring} />
                  ))}
                </span>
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
            </AnimatePresence>
          </div>
        </div>
      )}
    </AnimatePresence>
  )
}

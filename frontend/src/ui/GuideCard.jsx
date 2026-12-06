import { useEffect, useState } from 'react'
import { coachOffset } from '../state/guideLayout.js'
import { stepText } from '../state/guides.js'
import { useTargetRect } from './useTargetRect.js'

const SPOT_PAD = 6

const useViewportHeight = () => {
  const [h, setH] = useState(window.innerHeight)
  useEffect(() => {
    const on = () => setH(window.innerHeight)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return h
}

// Dims the screen, leaves a hole over the real control, and shows one
// numbered line in a coach card that sits on the side with more room.
export default function GuideCard({ step, index, total, weather, onNext, onSkip }) {
  const rect = useTargetRect(step?.target)
  const vh = useViewportHeight()
  if (!step) return null
  const last = index === total - 1

  return (
    <div className="fixed inset-0 z-40 pointer-events-none" data-guide-overlay>
      {rect ? (
        <div
          aria-hidden="true"
          className="guide-spot absolute"
          style={{ top: rect.top - SPOT_PAD, left: rect.left - SPOT_PAD, width: rect.width + SPOT_PAD * 2, height: rect.height + SPOT_PAD * 2 }}
        />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 bg-ink/50" />
      )}
      <div className="absolute inset-x-0 mx-auto w-full max-w-[390px] px-gutter-lg" style={coachOffset(rect, vh)}>
        <section role="dialog" aria-label="Guide step" className="tour-card pointer-events-auto px-gutter-md pt-gutter-sm pb-gutter-xs flex flex-col gap-gutter-xs">
          <p className="text-label-md font-semibold text-ink">
            <span className="font-extrabold text-periwinkle-deep">{index + 1}.</span> {stepText(step, { weather })}
          </p>
          <div className="flex items-center justify-end gap-gutter-sm">
            {!last && (
              <button type="button" onClick={onSkip} className="btn-spring min-h-[var(--spacing-touch)] min-w-[var(--spacing-touch)] px-gutter-md rounded-[var(--radius-ctl)] text-label-md font-semibold text-ink-2">
                Skip
              </button>
            )}
            <button type="button" onClick={onNext} className="tour-next btn-spring min-h-[var(--spacing-touch)] min-w-[var(--spacing-touch)] px-gutter-lg rounded-[var(--radius-ctl)] text-label-md font-semibold">
              {last ? 'Done' : 'Next'}
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { Pill } from './Sheet.jsx'

const CHIP_BG = {
  mint: 'bg-mint',
  lavender: 'bg-lavender',
  coral: 'bg-coral/25',
}

// Step route sheet: ONE instruction at a time ("Step N of M"), tick to
// advance, "Rewind to last step" (disabled on step 1), Undo toast 3s,
// confetti on arrival.
export default function StepSheet({ steps, stepIndex, onTick, onRewind, destination, onUndo }) {
  const [undo, setUndo] = useState(false)
  const timerRef = useRef(null)
  const last = steps.length - 1
  const arrived = stepIndex >= last
  const step = steps[Math.min(stepIndex, last)]
  const prevIndex = useRef(stepIndex)

  // The toast shows for 3s after a tick (forward move), not on rewind.
  useEffect(() => {
    if (stepIndex > prevIndex.current) {
      setUndo(true)
      clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setUndo(false), 3000)
    }
    prevIndex.current = stepIndex
    return () => clearTimeout(timerRef.current)
  }, [stepIndex])

  return (
    <section aria-label="Route steps" className="sheet-enter glass-strong rounded-t-xl rounded-b-none border-b-0 px-gutter-lg pt-gutter-sm pb-gutter-lg flex flex-col gap-gutter-sm">
      <div className="w-10 h-1 rounded-full bg-ink-2/25 mx-auto" />

      {!arrived ? (
        <>
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="text-label-md font-semibold text-ink-2 tabular-nums">
              Step {stepIndex + 1} of {steps.length}
            </span>
            <Pill icon={step.icon === 'directions_walk' ? 'directions_walk' : 'umbrella'}>{step.chip ?? 'Route'}</Pill>
          </div>

          <div className="rounded-lg bg-lavender/75 border border-periwinkle px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <span className="w-9 h-9 rounded-full bg-periwinkle-deep text-white flex items-center justify-center shrink-0">
                <span className="icon text-[20px]" aria-hidden="true">{step.icon}</span>
              </span>
              <div className="min-w-0">
                <p className="text-title-md font-extrabold text-ink truncate">{step.title}</p>
                {step.chip && (
                  <span className={`inline-block mt-gutter-xs px-gutter-sm py-gutter-xs rounded-full ${CHIP_BG[step.chipBg] ?? 'bg-mint'} text-label-sm font-semibold text-ink`}>
                    {step.chip}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-gutter-xs shrink-0">
              <button
                type="button"
                onClick={onRewind}
                disabled={stepIndex === 0}
                aria-label="Rewind to last step"
                className={`btn-spring w-11 h-11 rounded-full bg-white border flex items-center justify-center ${stepIndex === 0 ? 'border-white text-ink-2 opacity-40 cursor-default' : 'border-periwinkle text-periwinkle-deep'}`}
              >
                <span className="icon text-[20px]" aria-hidden="true">undo</span>
              </button>
              <button
                type="button"
                onClick={onTick}
                aria-label={`Mark step ${stepIndex + 1} done`}
                className="btn-spring tick-pop w-12 h-12 rounded-full bg-periwinkle-deep text-white flex items-center justify-center"
              >
                <span className="icon text-[24px]" aria-hidden="true">check</span>
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="relative rounded-lg bg-mint/85 border border-white p-gutter-md flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="w-11 h-11 rounded-full bg-white flex items-center justify-center shrink-0">
              <span className="icon text-[24px] text-success" aria-hidden="true">celebration</span>
            </span>
            <div>
              <p className="text-title-lg font-extrabold text-ink">You're here!</p>
              <p className="text-label-md font-semibold text-ink-2">{destination?.name ?? 'Destination'}{destination?.sub ? ` · ${destination.sub}` : ''}</p>
            </div>
          </div>
          <span className="px-gutter-sm py-gutter-xs rounded-full bg-lavender text-label-sm font-semibold text-ink shrink-0">
            {steps.length} of {steps.length}
          </span>
          {/* confetti burst */}
          <span className="confetti-dot absolute left-8 top-3 w-2.5 h-2.5 rounded-full bg-periwinkle" style={{ '--tx': '-18px', '--ty': '-24px' }} />
          <span className="confetti-dot absolute left-12 top-3 w-2.5 h-2.5 rounded-full bg-coral" style={{ '--tx': '20px', '--ty': '-26px' }} />
          <span className="confetti-dot absolute left-16 top-4 w-2 h-2 rounded-full bg-lavender" style={{ '--tx': '26px', '--ty': '-12px' }} />
          <span className="confetti-dot absolute right-10 top-4 w-2 h-2 rounded-full bg-success" style={{ '--tx': '-14px', '--ty': '-18px' }} />
        </div>
      )}

      {undo && stepIndex > 0 && !arrived && (
        <div className="flex justify-center">
          <div className="glass-strong rounded-full px-gutter-md py-gutter-xs flex items-center gap-gutter-sm">
            <span className="text-label-sm font-semibold text-ink">Step {stepIndex} done</span>
            <button type="button" onClick={() => { setUndo(false); onUndo() }} className="text-label-sm font-semibold text-periwinkle-deep underline">
              Undo
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

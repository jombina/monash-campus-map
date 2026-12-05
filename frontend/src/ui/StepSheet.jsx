import Sheet, { Pill } from './Sheet.jsx'

const CHIP_BG = {
  mint: 'bg-mint',
  lavender: 'bg-lavender',
  coral: 'bg-coral/25',
}

// Step route sheet: ONE instruction at a time ("Step N of M"), tick to
// advance, "Rewind to last step" (disabled on step 1), confetti on arrival.
export default function StepSheet({ steps, stepIndex, onTick, onRewind, destination, onDone }) {
  const last = steps.length - 1
  const arrived = stepIndex >= last
  const step = steps[Math.min(stepIndex, last)]

  return (
    <Sheet label="Route steps">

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
              <span className="w-11 h-11 rounded-full bg-periwinkle-deep text-white flex items-center justify-center shrink-0">
                <span className="icon text-[20px]" aria-hidden="true">{step.icon}</span>
              </span>
              <div className="min-w-0">
                <p className="text-sheet-title font-extrabold text-ink line-clamp-2">{step.title}</p>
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
              <p className="text-sheet-title font-extrabold text-ink">You're here!</p>
              <p className="text-label-md font-semibold text-ink-2">{destination?.name ?? 'Destination'}{destination?.sub ? ` · ${destination.sub}` : ''}</p>
            </div>
          </div>
          <button type="button" onClick={onDone} className="btn-spring shrink-0 min-w-[var(--spacing-touch)] min-h-[var(--spacing-touch)] px-gutter-lg rounded-full bg-periwinkle-deep text-white text-label-md font-semibold">
            Done
          </button>
          {/* confetti burst */}
          <span className="confetti-dot absolute left-8 top-3 w-2.5 h-2.5 rounded-full bg-periwinkle" style={{ '--tx': '-18px', '--ty': '-24px' }} />
          <span className="confetti-dot absolute left-12 top-3 w-2.5 h-2.5 rounded-full bg-coral" style={{ '--tx': '20px', '--ty': '-26px' }} />
          <span className="confetti-dot absolute left-16 top-4 w-2 h-2 rounded-full bg-lavender" style={{ '--tx': '26px', '--ty': '-12px' }} />
          <span className="confetti-dot absolute right-10 top-4 w-2 h-2 rounded-full bg-success" style={{ '--tx': '-14px', '--ty': '-18px' }} />
        </div>
      )}

    </Sheet>
  )
}

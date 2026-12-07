import Sheet, { Pill } from './Sheet.jsx'
import { placeName, placeSub } from './format/placeName.js'
import { routeSummary } from '../state/routeSummary.js'
import { useSpeakStep } from '../state/useSpeakStep.js'

const CHIP_BG = {
  mint: 'bg-mint',
  lavender: 'bg-lavender',
  coral: 'bg-coral/25',
}

// Step route sheet: ONE step at a time — the one the user is at. Confirming
// a step (tick) pops the next one and hides the previous; the back arrow
// returns to the prior step. Keeping a single row leaves the map open.
export default function StepSheet({ steps, stepIndex, onTick, onRewind, destination, onDone, option }) {
  const last = steps.length - 1
  const arrived = stepIndex >= last
  const step = steps[Math.min(stepIndex, last)]
  const voice = useSpeakStep(step.title)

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

          <p className="text-label-md font-semibold text-ink-2 tabular-nums">{routeSummary(option, steps)}</p>

          {/* Only the current step: previous ones hidden, future ones not shown yet. */}
          <ol className="flex flex-col gap-gutter-xs list-none m-0 p-0" aria-label="Walking steps">
            <li
              key={stepIndex}
              aria-current="true"
              className="flex items-center gap-gutter-sm rounded-lg px-gutter-sm py-gutter-sm bg-lavender/75 border border-periwinkle"
            >
              <span className="w-5 shrink-0 text-label-md font-bold tabular-nums text-periwinkle-deep">
                {stepIndex + 1}.
              </span>
              <span className="icon text-[18px] shrink-0 text-periwinkle-deep" aria-hidden="true">{step.icon}</span>
              <p className="step-title min-w-0 flex-1 text-sheet-body font-semibold text-ink leading-snug">{step.title}</p>
              {step.chip && (
                <span className={`shrink-0 px-gutter-sm py-gutter-xs rounded-full ${CHIP_BG[step.chipBg] ?? 'bg-mint'} text-label-sm font-semibold text-ink`}>
                  {step.chip}
                </span>
              )}
            </li>
          </ol>

          <div className="flex items-center justify-end gap-gutter-xs">
            {voice.available && (
              <button
                type="button"
                onClick={voice.toggle}
                aria-label={voice.on ? 'Turn step audio off' : 'Turn step audio on: every step is read aloud automatically'}
                aria-pressed={voice.on}
                className={`btn-spring w-11 h-11 rounded-full bg-white border flex items-center justify-center ${voice.on ? 'bg-periwinkle-deep border-periwinkle-deep text-white' : 'border-periwinkle text-periwinkle-deep'}`}
              >
                <span className="icon text-[20px]" aria-hidden="true">{voice.on ? 'volume_up' : 'volume_off'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onRewind}
              disabled={stepIndex === 0}
              aria-label="Back to previous step"
              className={`btn-spring w-11 h-11 rounded-full bg-white border flex items-center justify-center ${stepIndex === 0 ? 'border-white text-ink-2 opacity-40 cursor-default' : 'border-periwinkle text-periwinkle-deep'}`}
            >
              <span className="icon text-[20px]" aria-hidden="true">undo</span>
            </button>
            <button
              type="button"
              onClick={onTick}
              aria-label={`Confirm step ${stepIndex + 1} done`}
              className="btn-spring tick-pop w-12 h-12 rounded-full bg-periwinkle-deep text-white flex items-center justify-center"
            >
              <span className="icon text-[24px]" aria-hidden="true">check</span>
            </button>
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
              <p className="text-label-md font-semibold text-ink-2">{placeName(destination?.name) ?? 'Destination'}{destination?.sub ? ` · ${placeSub(destination.sub)}` : ''}</p>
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

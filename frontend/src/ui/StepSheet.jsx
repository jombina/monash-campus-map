import { useEffect, useRef } from 'react'
import Sheet, { Pill } from './Sheet.jsx'
import { placeName, placeSub } from './format/placeName.js'
import { routeSummary } from '../state/routeSummary.js'
import { useSpeakStep } from '../state/useSpeakStep.js'

const CHIP_BG = {
  mint: 'bg-mint',
  lavender: 'bg-lavender',
  coral: 'bg-coral/25',
}

// Step route sheet: every walking step as a short numbered row ("1.", "2.",
// ...), the current one highlighted; tick to advance, "Rewind to last step"
// (disabled on step 1), confetti on arrival. The list caps its height and
// scrolls inside (.steps-list in index.css), so the sheet stays short and
// the overlay insets it reports keep the map camera's open space over the
// route line and pins.
export default function StepSheet({ steps, stepIndex, onTick, onRewind, destination, onDone, option }) {
  const voice = useSpeakStep()
  const last = steps.length - 1
  const arrived = stepIndex >= last
  const step = steps[Math.min(stepIndex, last)]
  const currentRef = useRef(null)

  // The highlighted row stays in view when the list scrolls.
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'nearest' })
  }, [stepIndex])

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

          <ol className="steps-list flex flex-col gap-gutter-xs list-none m-0 p-0" aria-label="Walking steps">
            {steps.map((s, i) => {
              const state = i < stepIndex ? 'done' : i === stepIndex ? 'current' : 'next'
              return (
                <li
                  key={i}
                  ref={i === stepIndex ? currentRef : undefined}
                  aria-current={i === stepIndex ? 'true' : undefined}
                  className={`flex items-center gap-gutter-sm rounded-lg px-gutter-sm py-gutter-sm ${state === 'current' ? 'bg-lavender/75 border border-periwinkle' : state === 'done' ? 'opacity-40' : ''}`}
                >
                  <span className={`w-5 shrink-0 text-label-md font-bold tabular-nums ${state === 'current' ? 'text-periwinkle-deep' : 'text-ink-2'}`}>
                    {i + 1}.
                  </span>
                  <span className={`icon text-[18px] shrink-0 ${state === 'current' ? 'text-periwinkle-deep' : 'text-ink-2'}`} aria-hidden="true">{s.icon}</span>
                  <p className="step-title min-w-0 flex-1 text-sheet-body font-semibold text-ink leading-snug">{s.title}</p>
                  {s.chip && (
                    <span className={`shrink-0 px-gutter-sm py-gutter-xs rounded-full ${CHIP_BG[s.chipBg] ?? 'bg-mint'} text-label-sm font-semibold text-ink`}>
                      {s.chip}
                    </span>
                  )}
                </li>
              )
            })}
          </ol>

          <div className="flex items-center justify-end gap-gutter-xs">
            {voice.available && (
              <button
                type="button"
                onClick={() => voice.toggle(step.title)}
                aria-label={voice.speaking ? 'Stop reading step' : 'Read step aloud'}
                aria-pressed={voice.speaking}
                className={`btn-spring w-11 h-11 rounded-full bg-white border flex items-center justify-center ${voice.speaking ? 'border-periwinkle-deep text-periwinkle-deep' : 'border-periwinkle text-periwinkle-deep'}`}
              >
                <span className="icon text-[20px]" aria-hidden="true">{voice.speaking ? 'stop' : 'volume_up'}</span>
              </button>
            )}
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

import { useState } from 'react'
import { useRipple } from './useRipple.js'

const STOP_LOOK = {
  Eat: { icon: 'rice_bowl', bg: 'bg-coral/30', fg: '' },
  Print: { icon: 'print', bg: 'bg-lavender', fg: '' },
  Water: { icon: 'water_drop', bg: 'bg-mint', fg: '' },
  Class: { icon: 'school', bg: 'bg-periwinkle', fg: 'text-white' },
}
const FALLBACK_LOOK = { icon: 'place', bg: 'bg-lavender', fg: '' }

export default function PlanSheet({ plan, bufferMinutes, runId }) {
  const [added, setAdded] = useState(false)
  const ripple = useRipple()
  if (!plan.length) return null
  return (
    <section key={runId} aria-label="Time plan" className="sheet-enter glass-strong rounded-t-xl px-4 pt-2 pb-5">
      <div className="w-10 h-1 rounded-full bg-ink-2/25 mx-auto mb-2" />
      <div className="relative flex items-center justify-between gap-1 px-4 py-3">
        <div className="absolute left-10 right-10 top-7 h-1 rounded-full bg-periwinkle/50" />
        {plan.map((p, i) => {
          const look = STOP_LOOK[p.label] ?? FALLBACK_LOOK
          return (
            <div key={p.stopId + i} className="relative z-10 flex flex-col items-center gap-1 text-center">
              <div className={`stop-pop w-8 h-8 rounded-full ${look.bg} border-2 border-white flex items-center justify-center`} style={{ animationDelay: `${200 + i * 160}ms` }}>
                <span className={`icon text-[16px] ${look.fg}`}>{look.icon}</span>
              </div>
              <span className="text-label-sm font-medium tabular-nums">{p.label} · {p.minutes}m</span>
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="text-body-md text-steel tabular-nums">{bufferMinutes} min buffer left</span>
        <button
          type="button"
          onClick={(e) => {
            ripple(e)
            setAdded((v) => !v)
          }}
          className="relative overflow-hidden inline-flex items-center gap-1 min-h-11 px-4 py-2 rounded-full bg-white/90 border border-white transition-transform duration-180 active:scale-[0.96]"
        >
          <span className="icon text-[18px] text-periwinkle-deep">{added ? 'event_available' : 'calendar_add_on'}</span>
          <span className="text-label-md font-medium">{added ? 'Added to calendar' : 'Add to calendar'}</span>
        </button>
      </div>
    </section>
  )
}

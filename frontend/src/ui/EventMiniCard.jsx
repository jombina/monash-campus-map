import { motion } from 'motion/react'
import { Pill } from './Sheet.jsx'
import { press, sheetMotion } from './motion/presets.js'

const dateFmt = (d) => {
  try {
    return new Intl.DateTimeFormat('en-MY', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(d))
  } catch {
    return d
  }
}

// Event mini card (pin tap): name, date and time, room, organizer.
export function EventMiniCard({ event, onRoute, onClose }) {
  return (
    <motion.div {...sheetMotion} className="glass-strong rounded-xl p-gutter-md flex flex-col gap-gutter-md">
      <div className="flex items-start gap-gutter-sm">
        <span className="w-11 h-11 rounded-full bg-coral/25 flex items-center justify-center shrink-0">
          <span className="icon text-[22px] text-coral-ink" aria-hidden="true">star</span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sheet-title font-extrabold text-ink truncate">{event.eventName}</p>
          <p className="text-label-md font-semibold text-ink-2 truncate tabular-nums">
            {dateFmt(event.date)}{event.time ? ` · ${event.time}` : ''}
          </p>
        </div>
        <button type="button" onClick={onClose} className="btn-spring w-11 h-11 -mr-gutter-xs -mt-gutter-xs rounded-full flex items-center justify-center text-ink-2 shrink-0" aria-label="Close event card">
          <span className="icon text-[20px]" aria-hidden="true">close</span>
        </button>
      </div>
      <div className="flex items-center gap-gutter-sm">
        <Pill icon="location_on" className="min-w-0 min-h-[var(--spacing-touch)] px-gutter-md">{event.venue}</Pill>
        <motion.button
          {...press}
          type="button"
          onClick={onRoute}
          className="ml-auto min-h-[var(--spacing-touch)] px-gutter-lg rounded-full bg-periwinkle-deep text-white inline-flex items-center gap-gutter-xs shrink-0 shadow-[0_6px_18px_rgba(61,92,224,.35)]"
        >
          <span className="icon text-[20px]" aria-hidden="true">directions_walk</span>
          <span className="text-label-lg font-bold">Route</span>
        </motion.button>
      </div>
    </motion.div>
  )
}

// Event mini card (pin tap): name, date and time, room, organizer.

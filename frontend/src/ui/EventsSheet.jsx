import { motion } from 'motion/react'
import Sheet, { Pill } from './Sheet.jsx'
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
          <p className="text-title-lg font-extrabold text-ink truncate">{event.eventName}</p>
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

// Events list sheet: tapping a row flies to its pin.
export default function EventsSheet({ events, onPick, onClose }) {
  return (
    <Sheet label="Campus events">
      <div className="flex items-center justify-between">
        <span className="text-title-md font-extrabold text-ink">Events</span>
        <button type="button" onClick={onClose} className="btn-spring w-11 h-11 rounded-full bg-white/90 border border-white flex items-center justify-center text-ink-2" aria-label="Close events">
          <span className="icon text-[18px]" aria-hidden="true">close</span>
        </button>
      </div>
      <div className="flex flex-col gap-gutter-xs max-h-[280px] overflow-y-auto">
        {events?.map((e, i) => (
          <button
            key={`${e.eventName}-${i}`}
            type="button"
            onClick={() => onPick(e)}
            className="btn-spring w-full rounded-md bg-white/80 px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm text-left"
          >
            <div className="min-w-0">
              <p className="text-label-lg font-extrabold text-ink truncate">{e.eventName}</p>
              <p className="text-label-sm font-semibold text-ink-2 truncate">
                {dateFmt(e.date)}{e.time ? ` · ${e.time}` : ''}{e.organizer ? ` · ${e.organizer}` : ''}
              </p>
            </div>
            <Pill icon="location_on">{e.venue}</Pill>
          </button>
        ))}
        {!events?.length && <p className="text-label-md text-ink-2 px-gutter-sm">Snap an event poster to add one.</p>}
      </div>
    </Sheet>
  )
}

import { useRef, useState } from 'react'
import { motion } from 'motion/react'
import { buildUpcoming, timeLabel, dateLabel, dayHeader } from '../state/upcoming.js'
import { sheetSpring } from './motion/presets.js'
import { prefersReducedMotion } from './motion/reducedMotion.js'

// Rows grouped by day; headers only appear when the list spans more than one
// day ("Today", "Tomorrow", weekday name).
function rowsByDay(items, now) {
  const groups = []
  let currentDay = null
  for (const it of items) {
    const day = it.isPast ? 'Past' : dayHeader(it.start, now)
    if (day !== currentDay) {
      groups.push({ day, item: it })
      currentDay = day
    } else {
      groups.push({ day: null, item: it })
    }
  }
  const multiDay = new Set(items.map((it) => (it.isPast ? 'Past' : dayHeader(it.start, now)))).size > 1
  return { groups, multiDay }
}

// Notification-shade drop-down under the top bar: rows stagger in 40 ms
// apart; swiping up or tapping the map closes it.
export function UpcomingList({ items, unread = [], onPick, onEdit, onAddUnread, onClose, onAddTimetable, onAddEvent }) {
  const posterRef = useRef(null)
  const hasClasses = items.some((it) => it.kind === 'class')
  const reduced = prefersReducedMotion()
  const [now] = useState(() => new Date())
  const { groups, multiDay } = rowsByDay(items, now)
  const needPlace = items.filter((it) => it.needsPlace)

  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
      animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
      exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
      transition={{ ...sheetSpring, duration: 0.38 }}
      drag={reduced ? false : 'y'}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 0.4 }}
      onDragEnd={(_, info) => {
        if (info.offset.y < -30 || info.velocity.y < -400) onClose()
      }}
      className="glass-strong rounded-b-xl overflow-hidden z-30 flex flex-col max-h-[calc(100dvh-140px)]"
      role="list"
      aria-label="Upcoming"
    >
      {unread.length > 0 && onAddUnread && (
        <div className="shrink-0 px-gutter-lg py-gutter-sm flex items-center gap-gutter-icon bg-coral/20" data-testid="unread-notice">
          <span className="icon text-[20px] text-coral-ink shrink-0" aria-hidden="true">error</span>
          <span className="flex-1 text-label-md font-bold text-ink">{unread.length} {unread.length === 1 ? "class couldn't" : "classes couldn't"} be read</span>
          <button type="button" onClick={() => onAddUnread(0)} className="btn-spring min-h-[44px] px-gutter-md rounded-full bg-white text-label-md font-bold text-coral-ink">Add</button>
        </div>
      )}
      {onEdit && needPlace.length > 0 && (
        <button type="button" onClick={() => onEdit(needPlace[0])} data-testid="need-place-chip" className="btn-spring shrink-0 self-start ml-gutter-lg mt-gutter-sm px-gutter-sm min-h-[32px] rounded-full bg-coral/20 text-label-sm font-bold text-coral-ink inline-flex items-center gap-gutter-xs">
          <span className="icon text-[15px]" aria-hidden="true">add_location</span>
          {needPlace.length} {needPlace.length === 1 ? 'needs' : 'need'} a place
        </button>
      )}
      <div className="overflow-y-auto overscroll-contain min-h-0 max-h-[40dvh]">
      {groups.map(({ day, item }, i) => (
        <div key={item.id}>
          {multiDay && day && <p className="text-label-sm font-bold text-ink-2 px-gutter-lg pt-gutter-sm">{day}</p>}
          <div className="flex items-center">
          <motion.button
            type="button"
            role="listitem"
            onClick={() => (item.needsPlace && onEdit ? onEdit(item) : onPick(item))}
            initial={{ opacity: 0, y: reduced ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduced ? { duration: 0 } : { delay: 0.04 * i, ...sheetSpring }}
            className="btn-spring w-full min-h-[56px] px-gutter-lg py-gutter-sm flex items-center gap-gutter-md text-left"
          >
            <span className="text-label-lg font-extrabold text-ink tabular-nums shrink-0 w-[52px]">{item.isPast ? dateLabel(item.start) : timeLabel(item.start)}</span>
            <span className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
              <span className="flex items-center gap-gutter-icon min-w-0">
                {item.kind === 'event' && <span className="icon text-[16px] text-coral shrink-0" aria-label="Event">star</span>}
                <span className="text-body-md font-bold text-ink truncate">{item.title}</span>
              </span>
              {item.needsPlace ? (
                <span className="text-label-sm font-bold text-coral-ink truncate inline-flex items-center gap-gutter-xs"><span className="icon text-[15px]" aria-hidden="true">add_location</span>Set place</span>
              ) : (
                item.roomLabel && <span className="text-label-sm font-semibold text-ink-2 truncate">{item.roomLabel}</span>
              )}
            </span>
            {item.isPast && <span className="px-gutter-sm rounded-full bg-white border border-ink-2/30 text-label-sm font-bold text-ink-2 shrink-0">Past</span>}
            {item.isNext && <span className="px-gutter-sm rounded-full bg-mint text-label-sm font-bold text-success shrink-0">Next</span>}
            {!onEdit && <span className="icon text-[20px] text-ink-2 shrink-0" aria-hidden="true">chevron_right</span>}
          </motion.button>
          {onEdit && item.kind === 'class' && (
            <button type="button" onClick={() => onEdit(item)} aria-label={`Edit ${item.title}`} className="btn-spring w-11 h-11 mr-gutter-sm shrink-0 rounded-full flex items-center justify-center text-ink-2">
              <span className="icon text-[20px]" aria-hidden="true">edit</span>
            </button>
          )}
          </div>
        </div>
      ))}
      </div>
      {!hasClasses && onAddTimetable && (
        <button type="button" onClick={onAddTimetable} className="btn-spring w-full min-h-[56px] px-gutter-lg py-gutter-sm flex items-center gap-gutter-icon text-left border-t border-white/70">
          <span className="icon text-[20px] text-coral-ink shrink-0" aria-hidden="true">photo_camera</span>
          <span className="flex-1 text-body-md font-bold text-ink">Add your timetable</span>
          <span className="icon text-[20px] text-ink-2 shrink-0" aria-hidden="true">chevron_right</span>
        </button>
      )}
      {onAddEvent && (
        <>
          <button type="button" onClick={() => posterRef.current?.click()} className="btn-spring w-full min-h-[56px] px-gutter-lg py-gutter-sm flex items-center gap-gutter-icon text-left border-t border-white/70">
            <span className="icon text-[20px] text-coral shrink-0" aria-hidden="true">add_photo_alternate</span>
            <span className="flex-1 text-body-md font-bold text-ink">Add event poster</span>
            <span className="icon text-[20px] text-ink-2 shrink-0" aria-hidden="true">chevron_right</span>
          </button>
          <input ref={posterRef} type="file" accept="image/*" className="hidden" aria-hidden="true" onChange={(e) => { const f = e.target.files?.[0]; if (f) { onAddEvent(f); e.target.value = '' } }} />
        </>
      )}
    </motion.div>
  )
}

// Convenience wrapper used by tests: build the list from classes + events
// and render it. `now` must be passed explicitly (kept pure for the caller).
export default function Upcoming({ classes, events, now, onPick, onClose }) {
  return <UpcomingList items={buildUpcoming(classes, events, now ?? undefined)} onPick={onPick} onClose={onClose} />
}

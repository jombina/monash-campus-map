import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { buildUpcoming, timeLabel, dayHeader } from '../state/upcoming.js'
import { press, sheetSpring } from './motion/presets.js'
import { prefersReducedMotion } from './motion/reducedMotion.js'

const MIN_NARROW_PX = 360
const MIN_TITLE_CHARS = 8

// The Upcoming chip in the top bar. It never says "Upcoming": an
// event_upcoming icon stands for the list, followed by the next item
// ("14:00 · FIT2004 · 6304" + ▾ + count badge). With no timetable and no
// events it offers to add one (tap opens Snap). The drop-down lives in
// UpcomingList.
export function UpcomingChip({ items, onToggle, open }) {
  const next = items?.[0] ?? null
  const count = items?.length ?? 0
  const narrow = useNarrow(MIN_NARROW_PX)
  const roomShort = next?.roomLabel?.split(' · ').pop() ?? ''
  // Narrow widths (or a title that would truncate below the readable
  // minimum) fall back to icon + time + count badge only.
  const showTitle = !!next && !narrow && (next.title?.length ?? 0) >= MIN_TITLE_CHARS

  return (
    <motion.button
      {...press}
      type="button"
      onClick={onToggle}
      aria-label={next ? `Next: ${next.title}, ${timeLabel(next.start)}, ${count} items` : 'Add your timetable'}
      aria-expanded={open}
      className="btn-spring min-w-0 flex-1 h-[56px] px-gutter-sm rounded-full bg-lavender/90 border border-white flex items-center gap-gutter-icon text-ink"
    >
      <span className="icon text-[20px] text-periwinkle-deep shrink-0" aria-hidden="true">event_upcoming</span>
      {next ? (
        <>
          <span className="text-label-lg font-extrabold tabular-nums whitespace-nowrap shrink-0">{timeLabel(next.start)}</span>
          {showTitle && <span className="text-label-lg font-bold truncate min-w-0">{next.title}</span>}
          {showTitle && roomShort && <span className="text-label-lg font-bold truncate min-w-0 text-ink-2">{roomShort}</span>}
          {count > 1 && <span className="count-badge shrink-0" aria-hidden="true">{count}</span>}
          <motion.span
            className="icon text-[20px] text-periwinkle-deep shrink-0"
            animate={{ rotate: open ? 180 : 0 }}
            transition={{ duration: 0.2 }}
            aria-hidden="true"
          >expand_more</motion.span>
        </>
      ) : (
        <span className="text-label-lg font-bold text-ink-2 truncate">Add your timetable</span>
      )}
    </motion.button>
  )
}

function useNarrow(px) {
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.innerWidth < px)
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < px)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [px])
  return narrow
}

// Rows grouped by day; headers only appear when the list spans more than one
// day ("Today", "Tomorrow", weekday name).
function rowsByDay(items, now) {
  const groups = []
  let currentDay = null
  for (const it of items) {
    const day = dayHeader(it.start, now)
    if (day !== currentDay) {
      groups.push({ day, item: it })
      currentDay = day
    } else {
      groups.push({ day: null, item: it })
    }
  }
  const multiDay = new Set(items.map((it) => dayHeader(it.start, now))).size > 1
  return { groups, multiDay }
}

// Notification-shade drop-down under the top bar: rows stagger in 40 ms
// apart; swiping up or tapping the map closes it.
export function UpcomingList({ items, onPick, onClose }) {
  const reduced = prefersReducedMotion()
  const [now] = useState(() => new Date())
  const { groups, multiDay } = rowsByDay(items, now)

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
      className="glass-strong rounded-b-xl overflow-hidden z-30"
      role="list"
      aria-label="Upcoming"
    >
      {groups.map(({ day, item }, i) => (
        <div key={item.id}>
          {multiDay && day && <p className="text-label-sm font-bold text-ink-2 px-gutter-lg pt-gutter-sm">{day}</p>}
          <motion.button
            type="button"
            role="listitem"
            onClick={() => onPick(item)}
            initial={{ opacity: 0, y: reduced ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduced ? { duration: 0 } : { delay: 0.04 * i, ...sheetSpring }}
            className="btn-spring w-full min-h-[56px] px-gutter-lg py-gutter-sm flex items-center gap-gutter-md text-left"
          >
            <span className="text-label-lg font-extrabold text-ink tabular-nums shrink-0 w-[52px]">{timeLabel(item.start)}</span>
            <span className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
              <span className="flex items-center gap-gutter-xs min-w-0">
                {item.kind === 'event' && <span className="icon text-[16px] text-coral shrink-0" aria-label="Event">star</span>}
                <span className="text-body-md font-bold text-ink truncate">{item.title}</span>
              </span>
              {item.roomLabel && <span className="text-label-sm font-semibold text-ink-2 truncate">{item.roomLabel}</span>}
            </span>
            {item.isNext && <span className="px-gutter-sm rounded-full bg-mint text-label-sm font-bold text-success shrink-0">Next</span>}
            <span className="icon text-[20px] text-ink-2 shrink-0" aria-hidden="true">chevron_right</span>
          </motion.button>
        </div>
      ))}
    </motion.div>
  )
}

// Convenience wrapper used by tests: build the list from classes + events
// and render it. `now` must be passed explicitly (kept pure for the caller).
export default function Upcoming({ classes, events, now, onPick, onClose }) {
  return <UpcomingList items={buildUpcoming(classes, events, now ?? undefined)} onPick={onPick} onClose={onClose} />
}

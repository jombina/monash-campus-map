import { useMemo } from 'react'
import Sheet, { Pill } from './Sheet.jsx'

const dayName = (d) => new Intl.DateTimeFormat('en-MY', { weekday: 'long' }).format(new Date(d))

// "This week" sheet: remaining classes grouped by day; tapping a class
// flies the map to its room (glowing pin).
export default function ThisWeekSheet({ classes, onPick, onClose }) {
  const groups = useMemo(() => {
    const byDay = new Map()
    for (const c of classes ?? []) {
      const key = c.start ? dayName(c.start) : c.day ?? 'This week'
      if (!byDay.has(key)) byDay.set(key, [])
      byDay.get(key).push(c)
    }
    return [...byDay.entries()]
  }, [classes])

  return (
    <Sheet label="This week classes">
      <div className="flex items-center justify-between">
        <span className="text-title-md font-extrabold text-ink">This week</span>
        <div className="flex items-center gap-gutter-xs">
          <span className="px-gutter-sm py-gutter-xs rounded-full bg-mint text-label-sm font-semibold">{classes?.length ?? 0} left</span>
          <button type="button" onClick={onClose} className="btn-spring w-11 h-11 rounded-full bg-white/90 border border-white flex items-center justify-center text-ink-2" aria-label="Close this week">
            <span className="icon text-[18px]" aria-hidden="true">close</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-gutter-xs max-h-[300px] overflow-y-auto">
        {groups.map(([day, items]) => (
          <div key={day} className="flex flex-col gap-gutter-xs">
            <p className="text-label-sm font-semibold text-ink-2">{day}</p>
            {items.map((c, i) => (
              <button
                key={`${c.unitCode}-${i}`}
                type="button"
                onClick={() => onPick(c)}
                className="btn-spring w-full rounded-md bg-white/80 px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm text-left"
              >
                <span className="text-label-lg font-extrabold text-ink tabular-nums truncate">
                  {c.unitCode} · {c.startTime}
                </span>
                <span className="flex items-center gap-gutter-xs shrink-0">
                  {c.indoor !== false && <span className="icon text-[16px] text-periwinkle-deep" aria-hidden="true">roofing</span>}
                  <Pill>{c.building ? `${c.building.replace(/^B/, 'B')} · ${c.room}` : c.room}</Pill>
                </span>
              </button>
            ))}
          </div>
        ))}
        {!classes?.length && <p className="text-label-md text-ink-2 px-gutter-sm">No classes yet — snap your timetable to fill this in.</p>}
      </div>
    </Sheet>
  )
}

// Next class block under the top bar: unit, day/time, room, "in X min,
// leave by HH:MM". Tapping it flies the map to the room.
export default function NextClassCard({ nextClass, onTap }) {
  if (!nextClass) return null
  const { unitCode, type, room, building, level, day, startTime, endTime, minutesUntil, leaveBy } = nextClass
  return (
    <article
      onClick={onTap}
      className="hud-enter glass rounded-lg px-gutter-md py-gutter-sm cursor-pointer btn-spring"
      aria-label="Next class card"
    >
      <div className="flex items-center gap-gutter-sm min-w-0">
        <span className="icon text-[18px] text-periwinkle shrink-0" aria-hidden="true">schedule</span>
        <p className="text-title-md font-extrabold tabular-nums truncate">
          {unitCode ?? room} {type ?? ''}
        </p>
      </div>
      <div className="mt-gutter-xs flex items-center justify-between gap-gutter-sm">
        <span className="text-label-md font-semibold text-steel tabular-nums truncate">
          {day ?? ''} {startTime ?? ''}–{endTime ?? ''} · Room {room}
          {building ? ` · ${building} L${level}` : ''}
        </span>
        {minutesUntil != null && (
          <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-mint text-ink shrink-0">
            <span className="icon text-[14px] text-success" aria-hidden="true">directions_walk</span>
            <span className="text-label-sm font-semibold tabular-nums">
              in {minutesUntil} min{leaveBy ? ` · leave ${leaveBy}` : ''}
            </span>
          </span>
        )}
      </div>
    </article>
  )
}

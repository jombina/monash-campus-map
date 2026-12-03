const timeFormat = new Intl.DateTimeFormat('en-MY', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' })

export default function NextClassCard({ nextClass, onTap }) {
  const { room, building, level, start, freeMinutes, walkMinutes } = nextClass
  return (
    <article onClick={onTap} className="glass rounded-lg px-4 py-3 cursor-pointer transition-transform duration-180 ease-out active:scale-[0.98]">
      <div className="flex items-center gap-2 min-w-0">
        <span className="icon text-[18px] text-periwinkle shrink-0">schedule</span>
        <p className="text-title-md font-semibold tabular-nums truncate">
          Next: {room} · {timeFormat.format(new Date(start)).toUpperCase()} · {freeMinutes} min free
        </p>
      </div>
      <div className="mt-1 flex items-center justify-between">
        <span className="text-label-md font-medium text-steel">Block {building.replace(/^B/, '')} · Level {level}</span>
        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-lavender/75 border border-white/90">
          <span className="icon text-[14px] text-periwinkle-deep">directions_walk</span>
          <span className="text-label-md font-medium text-periwinkle-deep tabular-nums">{walkMinutes} min walk</span>
        </span>
      </div>
    </article>
  )
}

import Sheet, { Pill } from './Sheet.jsx'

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
    <div className="sheet-enter glass-strong rounded-lg p-gutter-md flex items-center justify-between gap-gutter-sm">
      <div className="flex items-center gap-gutter-sm min-w-0">
        <span className="w-9 h-9 rounded-full bg-coral/25 flex items-center justify-center shrink-0">
          <span className="icon text-[20px] text-coral-ink" aria-hidden="true">star</span>
        </span>
        <div className="min-w-0">
          <p className="text-title-md font-extrabold text-ink truncate">{event.eventName}</p>
          <p className="text-label-sm font-semibold text-ink-2 truncate">
            {dateFmt(event.date)}{event.time ? ` · ${event.time}` : ''} · {event.venue}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-gutter-xs shrink-0">
        <button type="button" onClick={onRoute} className="btn-spring min-h-[44px] px-gutter-md rounded-full bg-periwinkle-deep text-white inline-flex items-center gap-gutter-xs">
          <span className="icon text-[16px]" aria-hidden="true">directions</span>
          <span className="text-label-sm font-semibold">Route</span>
        </button>
        <button type="button" onClick={onClose} className="btn-spring w-9 h-9 rounded-full bg-white/90 border border-white flex items-center justify-center text-ink-2" aria-label="Close event card">
          <span className="icon text-[16px]" aria-hidden="true">close</span>
        </button>
      </div>
    </div>
  )
}

// Events list sheet: tapping a row flies to its pin.
export default function EventsSheet({ events, onPick, onClose }) {
  return (
    <Sheet label="Campus events">
      <div className="flex items-center justify-between">
        <span className="text-title-md font-extrabold text-ink">Events</span>
        <button type="button" onClick={onClose} className="btn-spring w-9 h-9 rounded-full bg-white/90 border border-white flex items-center justify-center text-ink-2" aria-label="Close events">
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
        {!events?.length && <p className="text-label-md text-ink-2 px-gutter-sm">No events saved — add one from Snap with an event poster.</p>}
      </div>
    </Sheet>
  )
}

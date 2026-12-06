import { useState } from 'react'
import Sheet from './Sheet.jsx'
import { classTitle } from '../state/classes.js'
import { roomLabel } from '../state/upcoming.js'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const field = 'w-full min-h-[44px] rounded-full bg-white/90 border border-white px-gutter-md text-body-md font-semibold text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-periwinkle'

// One class: place, day and times. `isNew` is a class typed in from a row
// the scan couldn't read, so its unit and type are editable too.
export default function ClassEditor({ cls, isNew, onChangePlace, onSave, onDelete, onClose }) {
  const [form, setForm] = useState(() => ({
    unitCode: cls.unitCode ?? '',
    type: cls.type ?? '',
    day: DAYS.find((d) => d.toLowerCase().startsWith((cls.day ?? '').toLowerCase().slice(0, 3)) && cls.day) ?? '',
    startTime: cls.startTime ?? '',
    endTime: cls.endTime ?? '',
  }))
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const place = cls.needsPlace ? null : roomLabel(cls)
  const ready = form.day && /^\d{2}:\d{2}$/.test(form.startTime) && (!isNew || form.unitCode.trim())

  return (
    <Sheet label="Edit class" className="!max-h-[45dvh]">
      <div className="flex items-center justify-between gap-gutter-sm">
        <span className="text-sheet-title font-extrabold text-ink truncate">{isNew ? 'Add class' : classTitle(cls)}</span>
        <button type="button" onClick={onClose} className="btn-spring w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-ink-2" aria-label="Close">
          <span className="icon text-[20px]" aria-hidden="true">close</span>
        </button>
      </div>
      {cls.text && <p className="text-label-sm font-semibold text-ink-2 break-words">Read: “{cls.text}”</p>}
      {isNew && (
        <div className="flex gap-gutter-xs">
          <input className={field} value={form.unitCode} onChange={set('unitCode')} placeholder="Unit, e.g. FIT1058" aria-label="Unit code" />
          <input className={field} value={form.type} onChange={set('type')} placeholder="Applied" aria-label="Class type" />
        </div>
      )}
      <button
        type="button"
        onClick={() => onChangePlace(form)}
        className={`btn-spring min-h-[48px] rounded-md px-gutter-md flex items-center gap-gutter-icon text-left ${place ? 'bg-white/80' : 'bg-coral/20 border-2 border-coral'}`}
      >
        <span className={`icon text-[20px] shrink-0 ${place ? 'text-periwinkle' : 'text-coral-ink'}`} aria-hidden="true">{place ? 'location_on' : 'add_location'}</span>
        <span className="flex-1 min-w-0 text-body-md font-bold text-ink truncate">{place ?? 'Set place'}</span>
        {place && <span className="text-label-sm font-semibold text-ink-2 shrink-0">Change place</span>}
      </button>
      <select className={field} value={form.day} onChange={set('day')} aria-label="Day">
        <option value="">Day</option>
        {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
      </select>
      <div className="flex gap-gutter-xs">
        <input type="time" className={field} value={form.startTime} onChange={set('startTime')} aria-label="Start time" />
        <input type="time" className={field} value={form.endTime} onChange={set('endTime')} aria-label="End time" />
      </div>
      <div className="flex gap-gutter-xs">
        {!isNew && (
          <button type="button" onClick={onDelete} className="btn-spring min-h-[44px] px-gutter-md rounded-full bg-white/90 text-coral-ink font-label text-label-md inline-flex items-center gap-gutter-icon">
            <span className="icon text-[20px]" aria-hidden="true">delete</span>
            Delete
          </button>
        )}
        <button type="button" disabled={!ready} onClick={() => onSave(form)} className="btn-spring flex-1 min-h-[44px] rounded-full bg-periwinkle-deep text-white font-label text-label-md disabled:opacity-40">
          Save
        </button>
      </div>
    </Sheet>
  )
}

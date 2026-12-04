import { useRef, useState } from 'react'
import Sheet, { Pill } from './Sheet.jsx'
import ClarifyCard from './ClarifyCard.jsx'

// Snap sheet: Take photo / Upload screenshot / Use sample timetable /
// Event poster / Snap my location. Timetable + event flows share the
// clarification round-trip (draft + followUp).
export default function SnapSheet({ busy, onTimetablePhoto, onTimetableText, onEvent, onSnapLocation, snapPosition, snapAlternatives, onPickAlternative, onDestination, onClose }) {
  const photoRef = useRef(null)
  const posterRef = useRef(null)
  const locateRef = useRef(null)
  const [paste, setPaste] = useState(false)
  const [text, setText] = useState('')
  const [dest, setDest] = useState('')

  return (
    <Sheet label="Snap actions">
      <div className="flex items-center justify-between">
        <span className="text-title-md font-extrabold text-ink">Snap</span>
        <button type="button" onClick={onClose} className="btn-spring w-11 h-11 rounded-full bg-white/90 border border-white flex items-center justify-center text-ink-2" aria-label="Close snap sheet">
          <span className="icon text-[18px]" aria-hidden="true">close</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-gutter-sm">
        <button
          type="button"
          disabled={busy}
          onClick={() => photoRef.current?.click()}
          className="btn-spring min-h-[56px] rounded-lg bg-coral/20 border border-white p-gutter-md flex items-center gap-gutter-sm disabled:opacity-50"
        >
          <span className="icon text-[22px] text-coral-ink" aria-hidden="true">photo_camera</span>
          <span className="text-label-md font-semibold text-ink">Take photo</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => posterRef.current?.click()}
          className="btn-spring min-h-[56px] rounded-lg bg-lavender/80 border border-white p-gutter-md flex items-center gap-gutter-sm disabled:opacity-50"
        >
          <span className="icon text-[22px] text-periwinkle-deep" aria-hidden="true">image</span>
          <span className="text-label-md font-semibold text-ink">Upload</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-gutter-xs">
        <button
          type="button"
          disabled={busy}
          onClick={() => setPaste((v) => !v)}
          className="btn-spring min-h-[44px] px-gutter-md rounded-full bg-white/85 border border-white text-label-sm font-semibold text-ink disabled:opacity-50"
        >
          <span className="icon text-[14px] text-periwinkle-deep" aria-hidden="true">event_note</span>
          Paste timetable text
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onTimetableText(null, true)}
          className="btn-spring min-h-[44px] px-gutter-md rounded-full bg-white/85 border border-white text-label-sm font-semibold text-periwinkle-deep disabled:opacity-50"
        >
          Use sample timetable
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => locateRef.current?.click()}
          className="btn-spring min-h-[44px] px-gutter-md rounded-full bg-white/85 border border-white text-label-sm font-semibold text-ink disabled:opacity-50"
        >
          <span className="icon text-[14px] text-coral-ink" aria-hidden="true">my_location</span>
          Snap my location
        </button>
      </div>

      {paste && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!text.trim()) return
            onTimetableText(text.trim())
            setText('')
            setPaste(false)
          }}
          className="flex flex-col gap-gutter-xs"
        >
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows="3"
            placeholder="Paste your timetable text here — Manglish or BM also can"
            aria-label="Timetable text"
            className="rounded-md bg-white/90 border border-white p-gutter-md text-body-md font-semibold text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-periwinkle"
          />
          <button type="submit" className="btn-spring min-h-[44px] rounded-full bg-periwinkle-deep text-white text-label-md font-semibold">
            Extract timetable
          </button>
        </form>
      )}

      {snapPosition && (
        <div className="rounded-lg bg-white/90 border border-periwinkle/50 p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="w-11 h-11 rounded-full bg-coral/25 flex items-center justify-center shrink-0">
              <span className="icon text-[18px] text-coral-ink" aria-hidden="true">my_location</span>
            </span>
            <p className="text-title-md font-extrabold text-ink">You're at {snapPosition.description ?? 'campus'}</p>
          </div>
          {snapAlternatives?.length > 0 && (
            <div className="flex flex-wrap gap-gutter-xs">
              <span className="text-label-sm font-semibold text-ink-2 self-center">Or:</span>
              {snapAlternatives.map((a, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => onPickAlternative(a)}
                  className="btn-spring min-h-[44px] px-gutter-sm py-gutter-xs rounded-full bg-lavender/80 text-label-sm font-semibold text-ink"
                >
                  {a.description}
                </button>
              ))}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (dest.trim()) onDestination(dest.trim())
            }}
            className="flex items-center gap-gutter-sm"
          >
            <input
              type="text"
              value={dest}
              onChange={(e) => setDest(e.target.value)}
              placeholder="Destination, e.g. 6305 or Library"
              aria-label="Destination"
              className="flex-1 min-w-0 min-h-[44px] rounded-full bg-white/95 border border-white px-gutter-md text-body-md font-semibold text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-periwinkle"
            />
            <button type="submit" className="btn-spring min-h-[44px] px-gutter-md rounded-full bg-periwinkle-deep text-white text-label-md font-semibold shrink-0">
              Route
            </button>
          </form>
        </div>
      )}

      {/* hidden file inputs: camera capture vs screenshot upload */}
      <input ref={photoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { onTimetablePhoto(f); e.target.value = '' } }} aria-hidden="true" />
      <input ref={posterRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { onEvent({ photo: f }); e.target.value = '' } }} aria-hidden="true" />
      <input ref={locateRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { onSnapLocation(f); e.target.value = '' } }} aria-hidden="true" />
    </Sheet>
  )
}

// Timetable result: detected classes with a Route button per class.
export function TimetableResult({ items, clarify, onRoute, onClarifyAnswer, busy }) {
  return (
    <div className="flex flex-col gap-gutter-sm">
      {items?.map((c, i) => (
        <div key={i} className="rounded-lg bg-white/90 border border-white p-gutter-md flex items-center justify-between gap-gutter-sm">
          <div className="min-w-0">
            <p className="text-title-md font-extrabold text-ink tabular-nums truncate">
              {c.unitCode} · {c.startTime}
            </p>
            <span className="inline-flex items-center gap-gutter-xs mt-gutter-xs">
              <Pill icon="location_on">
                {c.building ? `${c.building} · L${c.level} · ${c.room}` : c.room}
              </Pill>
            </span>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => onRoute(c)}
            className="btn-spring min-h-[44px] px-gutter-md rounded-full bg-periwinkle-deep text-white inline-flex items-center gap-gutter-xs shrink-0 disabled:opacity-50"
          >
            <span className="icon text-[16px]" aria-hidden="true">directions</span>
            <span className="text-label-md font-semibold">Route</span>
          </button>
        </div>
      ))}
      {clarify && <ClarifyCard question={clarify.question} known={clarify.known} onAnswer={onClarifyAnswer} />}
    </div>
  )
}

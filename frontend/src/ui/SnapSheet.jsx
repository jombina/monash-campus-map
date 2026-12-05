import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import Sheet from './Sheet.jsx'
import { sheetSpring } from './motion/presets.js'
import { prefersReducedMotion } from './motion/reducedMotion.js'

// Snap = timetable only. Three equal actions in one row (Photo / Upload /
// Paste); the paste textarea animates open only after tapping Paste.
export default function SnapSheet({ busy, onTimetablePhoto, onTimetableText, onClose }) {
  const photoRef = useRef(null)
  const uploadRef = useRef(null)
  const [paste, setPaste] = useState(false)
  const [text, setText] = useState('')
  const reduced = prefersReducedMotion()

  return (
    <Sheet label="Add your timetable">
      <div className="flex items-center justify-between">
        <span className="text-sheet-title font-extrabold text-ink">Add your timetable</span>
        <button type="button" onClick={onClose} className="btn-spring w-11 h-11 rounded-full bg-white/90 border border-white flex items-center justify-center text-ink-2" aria-label="Close">
          <span className="icon text-[20px]" aria-hidden="true">close</span>
        </button>
      </div>

      <div className="grid grid-cols-3 gap-gutter-sm">
        <button
          type="button"
          disabled={busy}
          onClick={() => photoRef.current?.click()}
          className="btn-spring min-h-[48px] rounded-lg bg-coral/20 border border-white py-gutter-sm flex flex-col items-center justify-center gap-gutter-icon disabled:opacity-50"
        >
          <span className="icon text-[20px] text-coral-ink" aria-hidden="true">photo_camera</span>
          <span className="text-label-md font-semibold text-ink">Photo</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => uploadRef.current?.click()}
          className="btn-spring min-h-[48px] rounded-lg bg-lavender/80 border border-white py-gutter-sm flex flex-col items-center justify-center gap-gutter-icon disabled:opacity-50"
        >
          <span className="icon text-[20px] text-periwinkle-deep" aria-hidden="true">image</span>
          <span className="text-label-md font-semibold text-ink">Upload</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setPaste((v) => !v)}
          aria-expanded={paste}
          className="btn-spring min-h-[48px] rounded-lg bg-mint/70 border border-white py-gutter-sm flex flex-col items-center justify-center gap-gutter-icon disabled:opacity-50"
        >
          <span className="icon text-[20px] text-success" aria-hidden="true">content_paste</span>
          <span className="text-label-md font-semibold text-ink">Paste</span>
        </button>
      </div>

      <AnimatePresence initial={false}>
        {paste && (
          <motion.form
            key="paste"
            initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ ...sheetSpring, duration: 0.3 }}
            onSubmit={(e) => {
              e.preventDefault()
              if (!text.trim()) return
              onTimetableText(text.trim())
              setText('')
              setPaste(false)
            }}
            className="overflow-hidden flex flex-col gap-gutter-sm"
          >
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows="3"
              placeholder="Paste your timetable text here — Manglish or BM also can"
              aria-label="Timetable text"
              className="rounded-md bg-white/90 border border-white p-gutter-md text-body-md font-semibold text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-periwinkle"
            />
            <button type="submit" className="btn-spring min-h-[48px] rounded-full bg-periwinkle-deep text-white text-label-md font-semibold">
              Read timetable
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      {/* hidden file inputs: camera capture vs screenshot upload */}
      <input ref={photoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { onTimetablePhoto(f); e.target.value = '' } }} aria-hidden="true" />
      <input ref={uploadRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { onTimetablePhoto(f); e.target.value = '' } }} aria-hidden="true" />
    </Sheet>
  )
}

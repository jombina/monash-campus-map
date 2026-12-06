import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import Sheet from './Sheet.jsx'
import { sheetSpring } from './motion/presets.js'
import { prefersReducedMotion } from './motion/reducedMotion.js'
import { SampleThumb, SamplePreview } from './SampleCard.jsx'

const TITLES = { choose: "What's in the photo?", timetable: 'Add your timetable', event: 'Add event poster', locate: 'Where I am' }

function Tile({ icon, label, tint, iconColor, ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={`btn-spring min-h-[48px] rounded-lg ${tint} border border-white py-gutter-sm flex flex-col items-center justify-center gap-gutter-icon disabled:opacity-50`}
    >
      <span className={`icon text-[20px] ${iconColor}`} aria-hidden="true">{icon}</span>
      <span className="text-label-md font-semibold text-ink text-center">{label}</span>
    </button>
  )
}

function FileInput({ inputRef, camera, onFile }) {
  return <input ref={inputRef} type="file" accept="image/*" capture={camera ? 'environment' : undefined} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { onFile(f); e.target.value = '' } }} aria-hidden="true" />
}

// The one photo button: pick what is in the photo, then Camera / Upload /
// Paste (timetable only). `samples` (Judge mode) adds each option's sample
// photo; onSample(kind) sends it like an upload.
export default function SnapSheet({ initialStep = 'choose', busy, samples, onSample, onTimetablePhoto, onTimetableText, onEventPhoto, onLocatePhoto, onClose }) {
  const photoRef = useRef(null)
  const uploadRef = useRef(null)
  const [step, setStep] = useState(initialStep)
  const [paste, setPaste] = useState(false)
  const [text, setText] = useState('')
  const [previewing, setPreviewing] = useState(false)
  const sample = samples?.[step]
  const reduced = prefersReducedMotion()
  const onPhoto = { timetable: onTimetablePhoto, event: onEventPhoto, locate: onLocatePhoto }[step]
  const back = () => {
    if (previewing) return setPreviewing(false)
    setStep('choose')
    setPaste(false)
  }

  return (
    <Sheet label={TITLES[step]}>
      <div className="flex items-center justify-between gap-gutter-sm">
        {step !== 'choose' && (
          <button type="button" onClick={back} className="btn-spring w-11 h-11 shrink-0 rounded-full bg-white/90 border border-white flex items-center justify-center text-ink-2" aria-label="Back">
            <span className="icon text-[20px]" aria-hidden="true">arrow_back</span>
          </button>
        )}
        <span className="flex-1 text-sheet-title font-extrabold text-ink">{TITLES[step]}</span>
        <button type="button" onClick={onClose} className="btn-spring w-11 h-11 shrink-0 rounded-full bg-white/90 border border-white flex items-center justify-center text-ink-2" aria-label="Close">
          <span className="icon text-[20px]" aria-hidden="true">close</span>
        </button>
      </div>

      {step === 'choose' && (
        <div className="grid grid-cols-3 gap-gutter-sm">
          <Tile icon="calendar_month" data-guide="snap-timetable" label="Timetable" tint="bg-coral/20" iconColor="text-coral-ink" disabled={busy} onClick={() => setStep('timetable')} />
          <Tile icon="add_photo_alternate" data-guide="snap-event" label="Event poster" tint="bg-lavender/80" iconColor="text-periwinkle-deep" disabled={busy} onClick={() => setStep('event')} />
          <Tile icon="my_location" data-guide="snap-locate" label="Where I am" tint="bg-mint/70" iconColor="text-success" disabled={busy} onClick={() => setStep('locate')} />
        </div>
      )}

      {previewing && sample && <SamplePreview sample={sample} busy={busy} onUse={() => onSample(step)} />}

      {step !== 'choose' && !previewing && (
        <div data-guide="snap-source" className="flex flex-col gap-gutter-sm">
          {sample && <SampleThumb sample={sample} disabled={busy} onOpen={() => { setPaste(false); setPreviewing(true) }} />}
          <div className={`grid gap-gutter-sm ${step === 'timetable' ? 'grid-cols-3' : 'grid-cols-2'}`}>
          <Tile icon="photo_camera" label="Photo" tint="bg-coral/20" iconColor="text-coral-ink" disabled={busy} onClick={() => photoRef.current?.click()} />
          <Tile icon="image" label="Upload" tint="bg-lavender/80" iconColor="text-periwinkle-deep" disabled={busy} onClick={() => uploadRef.current?.click()} />
          {step === 'timetable' && (
            <Tile icon="content_paste" label="Paste" tint="bg-mint/70" iconColor="text-success" disabled={busy} onClick={() => setPaste((v) => !v)} aria-expanded={paste} />
          )}
          </div>
        </div>
      )}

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
      <FileInput inputRef={photoRef} camera onFile={onPhoto} />
      <FileInput inputRef={uploadRef} onFile={onPhoto} />
    </Sheet>
  )
}

import { useRef } from 'react'
import Sheet from './Sheet.jsx'
import { TIPS, runTip } from '../state/tips.js'

const ROW = 'btn-spring min-h-[48px] shrink-0 rounded-md bg-white/80 px-gutter-sm py-gutter-xs flex items-center gap-gutter-sm text-left disabled:opacity-50'

// "What you can do": every row does the thing. The camera input lives here
// because a file picker only opens from the tap itself.
export default function TipsCard({ busy, handlers, onLocatePhoto, onReplay, onClose }) {
  const cameraRef = useRef(null)
  const all = { ...handlers, locatePhoto: () => cameraRef.current?.click() }

  return (
    <Sheet label="What you can do">
      <div className="flex items-center justify-between gap-gutter-sm">
        <span className="text-sheet-title font-extrabold text-ink">What you can do</span>
        <button type="button" onClick={onClose} className="btn-spring w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-ink-2" aria-label="Close">
          <span className="icon text-[20px]" aria-hidden="true">close</span>
        </button>
      </div>
      <div className="flex flex-col gap-gutter-xs">
        {TIPS.map((tip) => (
          <button key={tip.id} type="button" disabled={!!busy} onClick={() => runTip(tip, all)} className={ROW}>
            <span className={`w-9 h-9 shrink-0 rounded-full ${tip.tint} flex items-center justify-center`} aria-hidden="true">
              <span className={`icon text-[20px] ${tip.iconColor}`}>{tip.icon}</span>
            </span>
            <span className="min-w-0 flex flex-col">
              <span className="text-label-md font-bold text-ink">{tip.title}</span>
              <span className="text-label-sm text-ink-2 truncate">{tip.line}</span>
            </span>
          </button>
        ))}
      </div>
      <button type="button" onClick={onReplay} className="self-center shrink-0 min-h-[44px] px-gutter-md text-label-md font-semibold text-periwinkle-deep underline">
        Replay the tour
      </button>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { onLocatePhoto(f); e.target.value = '' } }} aria-hidden="true" />
    </Sheet>
  )
}

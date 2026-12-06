import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import Sheet from './Sheet.jsx'
import { press } from './motion/presets.js'
import { usePlaceSearch } from './usePlaceSearch.js'
import NoMatch from './NoMatch.jsx'
import { placeChip } from './format/placeChip.js'

// Round ◎ "Where am I" button on the map's right edge: the label is shown
// on the first view and fades after 3 s (aria-label stays).
export function LocateButton({ onClick, busy }) {
  const [labelled, setLabelled] = useState(true)

  // label fades after 3s; aria-label always stays
  useEffect(() => {
    const t = setTimeout(() => setLabelled(false), 3000)
    return () => clearTimeout(t)
  }, [])

  return (
    <motion.button
      {...press}
      type="button"
      onClick={onClick}
      disabled={busy === 'locate'}
      aria-label="Where am I"
      aria-busy={busy === 'locate'}
      className="btn-spring absolute right-[var(--spacing-gutter-md)] top-[40%] z-20 flex items-center gap-gutter-icon bg-white/92 rounded-full min-h-[44px] px-gutter-md border border-white shadow-[0_6px_18px_rgba(108,140,255,.28)] disabled:opacity-60"
    >
      <span className="locate-pulse w-9 h-9 rounded-full bg-periwinkle/20 flex items-center justify-center shrink-0" aria-hidden="true">
        <span className="icon text-[20px] text-periwinkle-deep">my_location</span>
      </span>
      <span className={`text-label-md font-bold text-ink whitespace-nowrap transition-opacity duration-500 ${labelled ? 'opacity-100' : 'opacity-0 w-0'}`}>
        Where am I
      </span>
    </motion.button>
  )
}

// Small sheet used when GPS fails or the fix is off campus: search plus
// nearby buildings, or take a photo instead (runs the existing snap flow).
export function LocateSheet({ places, searchAll = false, onPick, onPhoto, onClose }) {
  const [query, setQuery] = useState('')
  const results = usePlaceSearch(places, query, searchAll)
  const list = query.trim() ? results : results.slice(0, 6)
  const photoRef = useRef(null)

  return (
    <Sheet label="Where are you now">
      <div className="flex items-center justify-between">
        <span className="text-sheet-title font-extrabold text-ink">Where are you now?</span>
        <button type="button" onClick={onClose} className="btn-spring w-11 h-11 rounded-full flex items-center justify-center text-ink-2" aria-label="Close">
          <span className="icon text-[20px]" aria-hidden="true">close</span>
        </button>
      </div>
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Building or room"
        aria-label="Your location"
        className="w-full min-h-[var(--spacing-touch)] rounded-full bg-white/90 border border-white px-gutter-md text-body-md font-semibold text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-periwinkle"
      />
      <div className="flex flex-col gap-gutter-xs">
        {list.map((p) => (
          <button key={p.key ?? p.id} type="button" onClick={() => onPick(p)} className="btn-spring min-h-[48px] rounded-md bg-white/80 px-gutter-md flex items-center justify-between gap-gutter-sm text-left">
            <span className="text-label-lg font-bold text-ink truncate">{p.name}</span>
            <span className="text-label-sm font-semibold text-ink-2 shrink-0">{placeChip(p)}</span>
          </button>
        ))}
      </div>
      {!list.length && <NoMatch places={places} onPick={onPick} />}
      <button
        type="button"
        onClick={() => photoRef.current?.click()}
        className="btn-spring min-h-[48px] rounded-full bg-white/85 border border-white text-label-md font-semibold text-ink flex items-center justify-center gap-gutter-icon"
      >
        <span className="icon text-[20px] text-periwinkle-deep" aria-hidden="true">photo_camera</span>
        Take a photo instead
      </button>
      <input ref={photoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { onPhoto(f); e.target.value = '' } }} aria-hidden="true" />
    </Sheet>
  )
}

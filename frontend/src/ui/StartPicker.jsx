import { useMemo, useState } from 'react'
import Sheet from './Sheet.jsx'
import { usePlaceSearch } from './usePlaceSearch.js'
import NoMatch from './NoMatch.jsx'
import { placeChip } from './format/placeChip.js'

// "Where are you now?": search plus the nearest buildings to the destination.
export default function StartPicker({ places, destination, searchAll = false, onPick, onClose, title = 'Where are you now?' }) {
  const [query, setQuery] = useState('')
  const results = usePlaceSearch(places, query, searchAll)
  const list = useMemo(() => {
    const found = results.filter((p) => p.id !== destination?.id)
    if (query.trim() || !destination) return found
    const d = (p) => (p.lat - destination.lat) ** 2 + (p.lng - destination.lng) ** 2
    return found.toSorted((a, b) => d(a) - d(b)).slice(0, 5)
  }, [results, query, destination])

  return (
    <Sheet label={title.replace(/\?$/, '')}>
      <div className="flex items-center justify-between">
        <span className="text-sheet-title font-extrabold text-ink">{title}</span>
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
        className="w-full min-h-[44px] rounded-full bg-white/90 border border-white px-gutter-md text-body-md font-semibold text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-periwinkle"
      />
      <div className="flex flex-col gap-gutter-xs">
        {list.map((p) => (
          <button key={p.key ?? p.id} type="button" onClick={() => onPick(p)} className="btn-spring min-h-[48px] rounded-md bg-white/80 px-gutter-md flex items-center justify-between gap-gutter-sm text-left">
            <span className="text-label-lg font-bold text-ink truncate">{p.name}</span>
            <span className="text-label-sm font-semibold text-ink-2 shrink-0">{placeChip(p)}</span>
          </button>
        ))}
      </div>
      {!list.length && <NoMatch places={places.filter((p) => p.id !== destination?.id)} onPick={onPick} />}
    </Sheet>
  )
}

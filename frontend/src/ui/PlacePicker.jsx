import { useMemo, useState } from 'react'
import Sheet, { Pill } from './Sheet.jsx'
import { matchPlaces } from '../search/parseAskPlaces.js'

// Search sheet: From / To fields and a short list of mapped places only.
// Manglish/room-code input is accepted; matching is on the place list.
export default function PlacePicker({ places, snapPosition, initialFrom = null, initialTo = null, onGo, onClose }) {
  const [from, setFrom] = useState(initialFrom ?? (snapPosition ? { name: snapPosition.description ?? 'Your location', sub: `Level ${snapPosition.level ?? 1}` } : null))
  const [to, setTo] = useState(initialTo)
  const [query, setQuery] = useState('')
  const [picking, setPicking] = useState(initialTo && !initialFrom ? 'from' : 'to')

  const list = useMemo(() => {
    return matchPlaces(places, query)
  }, [places, query])

  const pick = (place) => {
    if (picking === 'from') {
      setFrom(place)
      setPicking('to')
    } else {
      setTo(place)
    }
    setQuery('')
  }

  const go = () => {
    if (from && to) onGo(from, to)
  }

  return (
    <Sheet label="Search from and to">
      <div className="flex items-center justify-between">
        <span className="text-sheet-title font-extrabold text-ink">Where to?</span>
        <button type="button" onClick={onClose} className="btn-spring w-11 h-11 rounded-full bg-white/90 border border-white flex items-center justify-center text-ink-2" aria-label="Close search">
          <span className="icon text-[20px]" aria-hidden="true">close</span>
        </button>
      </div>

      <div className="flex flex-col gap-gutter-xs" role="radiogroup" aria-label="Pick from or to">
        <button
          type="button"
          onClick={() => setPicking('from')}
          className={`min-h-[44px] rounded-full px-gutter-md flex items-center gap-gutter-icon text-left ${picking === 'from' ? 'bg-white border-2 border-periwinkle' : 'bg-white/90 border border-white'}`}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-coral shrink-0" />
          <span className={`text-body-md font-semibold truncate ${from ? 'text-ink' : 'text-ink-2'}`}>
            {from ? `From: ${from.name}` : 'From: pick a place'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setPicking('to')}
          className={`min-h-[44px] rounded-full px-gutter-md flex items-center gap-gutter-icon text-left ${picking === 'to' ? 'bg-white border-2 border-periwinkle' : 'bg-white/90 border border-white'}`}
        >
          <span className="icon text-[18px] text-periwinkle shrink-0" aria-hidden="true">search</span>
          <span className={`text-body-md font-semibold truncate ${to ? 'text-ink' : 'text-ink-2'}`}>
            {to ? `To: ${to.name}` : 'To: pick a place'}
          </span>
        </button>
      </div>

      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={picking === 'from' ? 'From where? e.g. Aud 2' : 'To where? e.g. Library, 6307'}
        aria-label="Filter places"
        className="w-full min-h-[44px] rounded-full bg-white/90 border border-white px-gutter-md text-body-md font-semibold text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-periwinkle"
      />

      <div className="flex flex-col gap-gutter-xs max-h-[240px] overflow-y-auto">
        {list.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => pick(p)}
            className="btn-spring min-h-[44px] rounded-md bg-white/80 px-gutter-md flex items-center justify-between text-left"
          >
            <span className="text-label-md font-semibold text-ink truncate">{p.name}</span>
            <Pill>{p.sub}</Pill>
          </button>
        ))}
        {!list.length && <p className="text-label-sm text-ink-2 px-gutter-sm">No mapped place matches that — try a room code like 6307.</p>}
      </div>

      <button
        type="button"
        disabled={!from || !to}
        onClick={go}
        className="btn-spring min-h-[44px] rounded-full bg-periwinkle-deep text-white inline-flex items-center justify-center gap-gutter-icon font-label text-label-md disabled:opacity-40"
      >
        <span className="icon text-[20px]" aria-hidden="true">directions</span>
        Find route
      </button>
    </Sheet>
  )
}

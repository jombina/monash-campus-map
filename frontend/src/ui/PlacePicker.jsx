import { useState } from 'react'
import Sheet, { Pill } from './Sheet.jsx'
import EndField from './EndField.jsx'
import NoMatch from './NoMatch.jsx'
import { placeChip } from './format/placeChip.js'
import { usePlaceSearch } from './usePlaceSearch.js'
import { snapLabel } from '../state/snapStart.js'

// Search sheet: From / To fields and a short list of mapped places only.
// Manglish/room-code input is accepted; matching is on the place list.
export default function PlacePicker({ places, snapPosition, initialFrom = null, initialTo = null, searchAll = false, onGo, onClose }) {
  const [from, setFrom] = useState(initialFrom ?? (snapPosition ? { name: (snapPosition.description && snapLabel(snapPosition)) || 'Your location', sub: `Level ${snapPosition.level ?? 1}` } : null))
  const [to, setTo] = useState(initialTo)
  const [query, setQuery] = useState('')
  // Both ends prefilled (by Ask): nothing to type, so neither row is a text box.
  const [picking, setPicking] = useState(initialFrom && initialTo ? null : initialTo ? 'from' : 'to')
  // Only a tap moves the cursor, so opening the sheet never raises the keyboard.
  const [tapped, setTapped] = useState(false)

  const list = usePlaceSearch(places, query, searchAll)

  const pick = (place) => {
    if (picking === 'from') {
      setFrom(place)
      setPicking(to ? null : 'to')
    } else {
      setTo(place)
      setPicking(from ? null : 'from')
    }
    setQuery('')
  }

  const activate = (end) => {
    setPicking(end)
    setTapped(true)
    setQuery('')
  }

  const field = (end) => ({ active: picking === end, focus: tapped, query, onQuery: setQuery, onActivate: () => activate(end) })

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

      <div className="flex flex-col gap-gutter-xs" role="group" aria-label="Pick from or to">
        <div data-guide="search-from" className="flex flex-col">
          <EndField label="From" icon={<span className="w-2.5 h-2.5 rounded-full bg-coral shrink-0" />} place={from} {...field('from')} />
        </div>
        <div data-guide="search-to" className="flex flex-col">
          <EndField label="To" icon={<span className="icon text-[18px] text-periwinkle shrink-0" aria-hidden="true">search</span>} place={to} {...field('to')} />
        </div>
      </div>

      {picking && (
        <div className="flex flex-col gap-gutter-xs max-h-[240px] overflow-y-auto">
          {list.map((p) => (
            <button
              key={p.key ?? p.id}
              type="button"
              onClick={() => pick(p)}
              aria-pressed={(picking === 'from' ? from : to)?.id === p.id}
              className="btn-spring min-h-[44px] rounded-md bg-white/80 px-gutter-md flex items-center justify-between text-left"
            >
              <span className="text-label-md font-semibold text-ink truncate">{p.name}</span>
              <Pill>{placeChip(p)}</Pill>
            </button>
          ))}
        </div>
      )}
      {picking && !list.length && <NoMatch places={places} onPick={pick} />}

      <button
        type="button"
        disabled={!from || !to}
        onClick={go}
        data-guide="find-route"
        className="btn-spring min-h-[44px] rounded-full bg-periwinkle-deep text-white inline-flex items-center justify-center gap-gutter-icon font-label text-label-md disabled:opacity-40"
      >
        <span className="icon text-[20px]" aria-hidden="true">directions</span>
        Find route
      </button>
    </Sheet>
  )
}

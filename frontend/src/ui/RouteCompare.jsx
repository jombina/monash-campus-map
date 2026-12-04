import Sheet, { Pill } from './Sheet.jsx'

const fmtOpen = (m) => (m <= 1 ? 'Fully covered' : `${Math.round(m)} m open`)

// Route comparison sheet: Covered vs Fastest cards (minutes, open-air
// metres). The covered card is recommended when Rain/Haze is on.
export default function RouteCompare({ options, chosen, weather, onChoose, destination, onClose }) {
  if (!options?.fastest) return null
  const rainy = weather !== 'Clear'
  const covered = options.covered

  return (
    <Sheet label="Compare routes">
      <div className="flex items-center justify-between gap-gutter-sm">
        <span className="text-title-md font-extrabold text-ink">
          {rainy ? (weather === 'Haze' ? 'Haze today — stay covered, ikut sini.' : "Hujan? Ikut sini.") : 'Two ways to go.'}
        </span>
        <button type="button" onClick={onClose} className="btn-spring w-9 h-9 rounded-full bg-white/90 border border-white flex items-center justify-center text-ink-2 shrink-0" aria-label="Close route options">
          <span className="icon text-[18px]" aria-hidden="true">close</span>
        </button>
      </div>

      {destination && (
        <div className="flex items-center gap-gutter-xs">
          <Pill icon="location_on">{destination.name}{destination.sub ? ` · ${destination.sub}` : ''}</Pill>
        </div>
      )}

      {covered && (
        <button
          type="button"
          onClick={() => onChoose('covered')}
          className={`btn-spring w-full min-h-[56px] rounded-lg px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm text-left ${chosen === 'covered' ? 'bg-lavender/75 border-2 border-periwinkle' : 'bg-white/85 border border-white'}`}
        >
          <div className="flex items-center gap-gutter-sm min-w-0">
            <span className="w-10 h-10 rounded-full bg-periwinkle-deep text-white flex items-center justify-center shrink-0">
              <span className="icon text-[20px]" aria-hidden="true">umbrella</span>
            </span>
            <div className="min-w-0">
              <p className="text-title-md font-extrabold text-ink tabular-nums">Covered · {covered.minutes} min</p>
              <p className="text-label-sm font-semibold text-ink-2 truncate">{fmtOpen(covered.openMetres)}{covered.via?.name ? ` · ${covered.via.name}` : covered.via ? ` · ${covered.via}` : ''}</p>
            </div>
          </div>
          {rainy && chosen !== 'fastest' && (
            <span className="px-gutter-sm py-gutter-xs rounded-full bg-mint text-label-sm font-semibold text-ink shrink-0">Recommended</span>
          )}
        </button>
      )}

      <button
        type="button"
        onClick={() => onChoose('fastest')}
        className={`btn-spring w-full min-h-[56px] rounded-lg px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm text-left ${chosen === 'fastest' || !covered ? 'bg-lavender/75 border-2 border-periwinkle' : 'bg-white/85 border border-white'}`}
      >
        <div className="flex items-center gap-gutter-sm min-w-0">
          <span className="w-10 h-10 rounded-full bg-coral/25 text-coral-ink flex items-center justify-center shrink-0">
            <span className="icon text-[20px]" aria-hidden="true">directions_walk</span>
          </span>
          <div className="min-w-0">
            <p className="text-title-md font-extrabold text-ink tabular-nums">Fastest · {options.fastest.minutes} min</p>
            <p className="text-label-sm font-semibold text-ink-2">{fmtOpen(options.fastest.openMetres)}</p>
          </div>
        </div>
        {rainy ? (
          <span className="text-label-sm font-semibold text-coral-ink shrink-0">Exposed</span>
        ) : (
          !covered && <span className="px-gutter-sm py-gutter-xs rounded-full bg-mint text-label-sm font-semibold text-ink shrink-0">Recommended</span>
        )}
      </button>
    </Sheet>
  )
}

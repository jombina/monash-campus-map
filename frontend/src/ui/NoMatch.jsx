import { quickPicks } from '../search/quickPicks.js'

export default function NoMatch({ places, onPick }) {
  return (
    <div className="flex flex-col gap-gutter-xs">
      <p className="text-label-sm text-ink-2 px-gutter-sm">No mapped place matches that, try a room code like 6307.</p>
      <div className="flex flex-wrap gap-gutter-xs">
        {quickPicks(places).map((p) => (
          <button key={p.id} type="button" onClick={() => onPick(p)} className="btn-spring min-h-[44px] rounded-full bg-white/90 border border-white px-gutter-md text-label-md font-semibold text-ink">
            {p.name}
          </button>
        ))}
      </div>
    </div>
  )
}

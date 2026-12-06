// One end of the route: a button showing the pick, or a text box while it is being picked.
export default function EndField({ label, icon, place, active, focus, query, onQuery, onActivate }) {
  const shown = `${label}: ${place?.name ?? 'pick a place'}`
  const shell = 'min-h-[44px] rounded-full px-gutter-md flex items-center gap-gutter-icon text-left text-body-md font-semibold'

  if (!active) {
    return (
      <button type="button" onClick={onActivate} className={`${shell} bg-white/90 border border-white`}>
        {icon}
        <span className={`truncate ${place ? 'text-ink' : 'text-ink-2'}`}>{shown}</span>
      </button>
    )
  }
  return (
    <label className={`${shell} bg-white border-2 border-periwinkle cursor-text`}>
      {icon}
      <span className="text-ink shrink-0">{label}:</span>
      <input
        type="text"
        autoFocus={focus}
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        placeholder={place?.name ?? (label === 'From' ? 'type a place, e.g. Aud 2' : 'type a place, e.g. 6307')}
        aria-label="Filter places"
        className="flex-1 min-w-0 self-stretch bg-transparent text-ink placeholder:text-ink-2 focus:outline-none"
      />
    </label>
  )
}

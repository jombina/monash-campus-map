export default function AgentSteps({ trace, open, onToggle }) {
  if (!trace.length) return null
  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="glass-strong inline-flex items-center gap-1 min-h-10 px-3 py-2 rounded-full transition-transform duration-180 hover:scale-[1.03] active:scale-[0.96]"
      >
        <span className="icon text-[16px] text-periwinkle">auto_awesome</span>
        <span className="text-label-md font-medium">Agent steps</span>
        <span className="icon text-[16px] text-ink-2 transition-transform duration-180" style={{ transform: open ? 'rotate(180deg)' : 'none' }}>expand_more</span>
      </button>
      {open && (
        <ol className="fade-in glass-strong rounded-lg p-3 w-[236px] flex flex-col gap-2">
          {trace.map((t, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="icon text-[15px] text-success shrink-0 mt-0.5">check_circle</span>
              <span className="min-w-0">
                <span className="block text-label-md font-medium">{t.step}</span>
                <span className="block text-label-sm text-ink-2 tabular-nums">
                  {[t.model, t.tool].filter(Boolean).join(' · ')} · {t.ms} ms
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

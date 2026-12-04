// Floating pill: Snap and Ask as 56px buttons in one glass pill.
export default function ActionPill({ onSnap, onAsk, busy, listening }) {
  return (
    <div className="pill-enter flex justify-center px-gutter-lg">
      <div className="glass-strong rounded-full p-gutter-xs flex items-center gap-gutter-sm">
        <button
          type="button"
          onClick={onSnap}
          disabled={!!busy}
          aria-label="Snap timetable or location"
          aria-busy={busy === 'snap'}
          className="btn-spring glass-coral w-[56px] h-[56px] rounded-full flex flex-col items-center justify-center text-ink disabled:opacity-60"
        >
          <span className="icon text-[22px]" aria-hidden="true">photo_camera</span>
          <span className="text-label-sm font-semibold">Snap</span>
        </button>
        <button
          type="button"
          onClick={onAsk}
          disabled={!!busy}
          aria-label="Ask voice assistant"
          aria-busy={busy === 'ask'}
          className={`btn-spring relative glass-coral w-[56px] h-[56px] rounded-full flex flex-col items-center justify-center text-ink disabled:opacity-60 ${listening ? 'ask-busy' : ''}`}
        >
          {listening && <span className="ask-wave-ring absolute inset-0 rounded-full border-2 border-coral pointer-events-none" aria-hidden="true" />}
          <span className="icon text-[22px]" aria-hidden="true">mic</span>
          <span className="text-label-sm font-semibold">Ask</span>
        </button>
      </div>
    </div>
  )
}

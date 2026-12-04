const WEATHER = {
  Clear: { icon: 'wb_sunny', label: 'Clear' },
  Rain: { icon: 'rainy', label: 'Rain' },
  Haze: { icon: 'mist', label: 'Haze' },
}

const timeFmt = (d) => new Intl.DateTimeFormat('en-MY', { hour: 'numeric', minute: '2-digit', hour12: false, timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(d))

// One top bar: logo (APP_NAME) + next class + weather chip + search icon
// that opens the From/To place picker. Without a timetable it prompts the
// student to snap one instead of showing a class.
export default function TopBar({ nextClass, timetable, weather, onWeather, onSearch, onClass, onSnap }) {
  const w = WEATHER[weather] ?? WEATHER.Clear
  const hasTimetable = timetable?.length > 0
  const next = hasTimetable
    ? `${nextClass?.unitCode ?? nextClass?.room} · ${timeFmt(nextClass?.start ?? nextClass?.startTime)}`
    : 'Snap your timetable'
  return (
    <header className="hud-enter glass-strong rounded-full min-h-[56px] pl-gutter-xs pr-gutter-xs py-gutter-xs flex items-center justify-between gap-gutter-sm">
      <button
        type="button"
        onClick={hasTimetable ? onClass : onSnap}
        className="flex items-center gap-gutter-sm min-w-0 min-h-[var(--spacing-touch)] pr-gutter-xs"
        aria-label={hasTimetable ? 'Next class' : 'Snap your timetable'}
      >
        <div className="logo-walk w-11 h-11 rounded-full bg-lavender/90 border border-white flex items-center justify-center shrink-0">
          <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none" aria-hidden="true">
            <path d="M18 5.5C14.2 7.4 10.6 8.2 7.5 8.5C6.7 8.6 6.1 9.3 6.1 10.1V17.4C6.1 24.1 11.1 29.2 17.3 31.3C17.75 31.45 18.25 31.45 18.7 31.3C24.9 29.2 29.9 24.1 29.9 17.4V10.1C29.9 9.3 29.3 8.6 28.5 8.5C25.4 8.2 21.8 7.4 18 5.5Z" fill="#6C8CFF" />
            <path d="M11.5 16.5C11.5 12.9 14.4 10.2 18 10.2C21.6 10.2 24.5 12.9 24.5 16.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.85" />
            <circle cx="18" cy="19.2" r="3.4" fill="#FF8A7A" />
          </svg>
        </div>
        <span className="text-label-lg font-extrabold text-ink tabular-nums truncate">{hasTimetable ? `Next: ${next}` : next}</span>
      </button>

      <div className="flex items-center gap-gutter-xs shrink-0">
        <button
          type="button"
          onClick={onWeather}
          aria-label={`Weather: ${w.label}, tap to change`}
          className="btn-spring inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-sm py-gutter-xs rounded-full bg-lavender/90 border border-white text-ink"
        >
          <span className="icon text-[18px] text-periwinkle-deep" aria-hidden="true">{w.icon}</span>
          <span className="text-label-md font-bold">{w.label}</span>
        </button>

        <button
          type="button"
          onClick={onSearch}
          aria-label="Search campus"
          className="btn-spring w-11 h-11 rounded-full bg-white/95 border border-white flex items-center justify-center text-periwinkle-deep"
        >
          <span className="icon text-[20px]" aria-hidden="true">search</span>
        </button>
      </div>
    </header>
  )
}

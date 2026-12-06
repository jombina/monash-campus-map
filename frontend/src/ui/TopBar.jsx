export default function TopBar() {
  return (
    <header className="glass rounded-xl px-3 py-2 flex items-center gap-2">
      <div className="w-10 h-10 rounded-sm bg-lavender/90 border border-white flex items-center justify-center">
        <svg viewBox="0 0 36 36" className="w-8 h-8 logo-walk" fill="none" aria-hidden="true">
          <path d="M4 15.5 H8.5" stroke="#6C8CFF" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.7" />
          <path d="M3 20 H7" stroke="#6C8CFF" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.5" />
          <path d="M17.5 26.5 L15 31.5" stroke="#6C8CFF" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M21 26.5 L24.5 30.5" stroke="#6C8CFF" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M19.5 6C14.53 6 10.5 9.95 10.5 14.82C10.5 19.72 16.45 25.4 18.62 27.28C19.13 27.72 19.87 27.72 20.38 27.28C22.55 25.4 28.5 19.72 28.5 14.82C28.5 9.95 24.47 6 19.5 6Z" fill="#6C8CFF" />
          <circle cx="19.5" cy="14.5" r="3.6" fill="#FF8A7A" />
        </svg>
      </div>
      <span className="text-title-lg font-semibold tracking-tight">
        Kampus<span className="text-coral-ink">OTW</span>
      </span>
    </header>
  )
}

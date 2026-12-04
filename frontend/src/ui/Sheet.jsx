// Shared bottom-sheet shell: spring up 380ms, grab handle, glass panel.
export default function Sheet({ children, label, className = '' }) {
  return (
    <section key="sheet" aria-label={label} className={`sheet-enter glass-strong rounded-t-xl rounded-b-none border-b-0 px-gutter-lg pt-gutter-sm pb-gutter-lg flex flex-col gap-gutter-sm ${className}`}>
      <div className="w-10 h-1 rounded-full bg-ink-2/25 mx-auto" />
      {children}
    </section>
  )
}

// Soft pill label with a filled Material Symbols icon (Stitch staple).
export function Pill({ icon, children, bg = 'bg-lavender', fg = 'text-ink', className = '' }) {
  return (
    <span className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full ${bg} ${fg} ${className}`}>
      {icon && <span className="icon text-[14px] text-periwinkle-deep" aria-hidden="true">{icon}</span>}
      <span className="text-label-sm tabular-nums">{children}</span>
    </span>
  )
}

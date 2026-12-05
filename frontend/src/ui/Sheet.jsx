import { motion } from 'motion/react'
import { sheetMotion } from './motion/presets.js'

// Shared bottom-sheet shell: springs up, grab handle, glass panel. Sides
// 20px, 16px between groups (tokens in index.css).
export default function Sheet({ children, label, className = '' }) {
  return (
    <motion.section
      {...sheetMotion}
      aria-label={label}
      className={`sheet-panel glass-strong rounded-t-xl rounded-b-none border-b-0 px-[var(--spacing-sheet-side)] pt-gutter-sm gap-[var(--spacing-sheet-group)] flex flex-col ${className}`}
    >
      <div className="w-10 h-1.5 rounded-full bg-ink-2/25 mx-auto shrink-0" />
      {children}
    </motion.section>
  )
}

// Soft pill label with a filled Material Symbols icon (Stitch staple).
export function Pill({ icon, children, bg = 'bg-lavender', fg = 'text-ink', className = '' }) {
  return (
    <span className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full ${bg} ${fg} ${className}`}>
      {icon && <span className="icon text-[15px] text-periwinkle-deep" aria-hidden="true">{icon}</span>}
      <span className="text-label-sm tabular-nums truncate">{children}</span>
    </span>
  )
}

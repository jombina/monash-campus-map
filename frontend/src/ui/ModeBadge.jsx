import { motion } from 'motion/react'
import { press } from './motion/presets.js'

// The only visible difference between modes. Tapping it returns to the
// entry screen to switch mode.
export default function ModeBadge({ mode, onSwitch }) {
  return (
    <motion.button
      {...press}
      type="button"
      onClick={onSwitch}
      aria-label={`Switch mode (${mode.badge})`}
      className="mode-badge shrink-0 inline-flex items-center gap-gutter-icon min-h-[var(--spacing-touch)] px-gutter-md text-label-sm font-semibold text-ink"
    >
      <span className={`mode-dot mode-dot-${mode.id}`} aria-hidden="true" />
      <span className="whitespace-nowrap">{mode.badge}</span>
      <span className="icon text-[18px] text-ink-2" aria-hidden="true">swap_horiz</span>
    </motion.button>
  )
}

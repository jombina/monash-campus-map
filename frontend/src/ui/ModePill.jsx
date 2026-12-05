import { motion } from 'motion/react'
import { press } from './motion/presets.js'

// Small vertical pill beside the next-up card: the mode (tap to switch)
// and, in Demo mode, "?" to replay the tour.
export default function ModePill({ mode, onSwitch, onTour }) {
  return (
    <div className="mode-badge shrink-0 w-12 flex flex-col items-stretch overflow-hidden">
      <motion.button
        {...press}
        type="button"
        onClick={onSwitch}
        aria-label={`Switch mode (${mode.badge})`}
        className="h-[var(--spacing-touch)] flex flex-col items-center justify-center gap-[3px] text-[11px] leading-none font-semibold text-ink"
      >
        <span className={`mode-dot mode-dot-${mode.id}`} aria-hidden="true" />
        <span>{mode.short}</span>
      </motion.button>
      {onTour && (
        <motion.button
          {...press}
          type="button"
          onClick={onTour}
          aria-label="Show tips"
          className="h-[var(--spacing-touch)] flex items-center justify-center text-ink-2 border-t border-[var(--color-line)]"
        >
          <span className="icon text-[20px]" aria-hidden="true">help</span>
        </motion.button>
      )}
    </div>
  )
}

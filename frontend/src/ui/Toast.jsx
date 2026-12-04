import { motion } from 'motion/react'
import { toastMotion } from './motion/presets.js'

// One-line toast that slides in and out (parent wraps it in AnimatePresence).
export default function Toast({ children, actionLabel, onAction }) {
  return (
    <motion.div {...toastMotion} role="status" className="flex justify-center px-gutter-lg">
      <div className="glass-strong rounded-full min-h-[var(--spacing-touch)] px-gutter-lg flex items-center gap-gutter-sm">
        <span className="text-label-md font-semibold text-ink">{children}</span>
        {actionLabel && (
          <button type="button" onClick={onAction} className="min-h-[var(--spacing-touch)] text-label-md font-bold text-periwinkle-deep underline">
            {actionLabel}
          </button>
        )}
      </div>
    </motion.div>
  )
}

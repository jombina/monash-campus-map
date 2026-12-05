import { useEffect } from 'react'
import { motion } from 'motion/react'
import { toastMotion } from './motion/presets.js'

// One-line toast that slides in and out (parent wraps it in AnimatePresence).
// Plain status lines auto-dismiss after 3 s (long ones 7 s); toasts with an
// action stay.
export default function Toast({ children, actionLabel, onAction, onAutoDismiss }) {
  const long = typeof children === 'string' && children.length > 60
  useEffect(() => {
    if (actionLabel || !onAutoDismiss) return undefined
    const t = setTimeout(() => onAutoDismiss(), long ? 7000 : 3000)
    return () => clearTimeout(t)
  }, [actionLabel, onAutoDismiss, long])

  return (
    <motion.div {...toastMotion} role="status" className="flex justify-center px-gutter-lg">
      <div className={`glass-strong ${long ? 'rounded-lg py-gutter-sm' : 'rounded-full'} min-w-0 min-h-[var(--spacing-touch)] px-gutter-lg flex items-center gap-gutter-icon`}>
        <span className="min-w-0 break-words text-label-md font-semibold text-ink">{children}</span>
        {actionLabel && (
          <button type="button" onClick={onAction} className="min-h-[var(--spacing-touch)] text-label-md font-bold text-periwinkle-deep underline">
            {actionLabel}
          </button>
        )}
      </div>
    </motion.div>
  )
}

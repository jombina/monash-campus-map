import { motion } from 'motion/react'
import { press, toastMotion } from './motion/presets.js'

// One-tap "Did this help?" after arrival (User mode only).
export default function HelpedPrompt({ onAnswer }) {
  return (
    <motion.div {...toastMotion} className="flex justify-center px-gutter-lg" role="group" aria-label="Did this help?">
      <div className="mode-surface min-h-[var(--spacing-touch)] pl-gutter-lg pr-gutter-xs flex items-center gap-gutter-sm">
        <span className="text-label-md font-semibold text-ink">Did this help?</span>
        {['yes', 'no'].map((a) => (
          <motion.button
            {...press}
            key={a}
            type="button"
            onClick={() => onAnswer(a)}
            className="min-w-[var(--spacing-touch)] min-h-[var(--spacing-touch)] px-gutter-md rounded-[var(--radius-ctl)] text-label-md font-semibold text-ink capitalize"
          >
            {a}
          </motion.button>
        ))}
      </div>
    </motion.div>
  )
}

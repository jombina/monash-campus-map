import { AnimatePresence, motion } from 'motion/react'

const ICON = { Clear: 'wb_sunny', Rain: 'rainy', Haze: 'mist', Hot: 'thermostat' }

// One plain answer under the top bar; cross-fades when the weather changes.
export default function AnswerLine({ text, weather }) {
  return (
    <div className="answer-line w-full min-h-[var(--spacing-touch)] px-gutter-md py-gutter-xs flex items-center" role="status" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={text}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ type: 'spring', duration: 0.32, bounce: 0.15 }}
          className="flex items-center gap-gutter-icon min-w-0"
        >
          <span className={`icon text-[20px] shrink-0 answer-icon-${(weather ?? 'Clear').toLowerCase()}`} aria-hidden="true">{ICON[weather] ?? ICON.Clear}</span>
          <span className="text-label-md font-semibold text-ink leading-snug">{text}</span>
        </motion.span>
      </AnimatePresence>
    </div>
  )
}

import { AnimatePresence, motion } from 'motion/react'

const ICON = { Clear: 'wb_sunny', Rain: 'rainy', Haze: 'mist', Hot: 'thermostat' }

// Small pill under the top bar carrying the backend's weather line ("Rain in
// 15 min, leave now"). Fades in on first data; when the line changes the new
// one fades in over it. Export only — the mode session places it.
export default function WeatherLine({ data }) {
  const line = data?.line
  if (!line) return null
  const icon = ICON[data?.mode] ?? ICON.Clear
  return (
    <AnimatePresence initial={false}>
      <motion.div
        key={line}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        role="status"
        aria-live="polite"
        className="glass-strong rounded-full min-h-[var(--spacing-touch)] px-gutter-lg flex items-center gap-gutter-icon mx-gutter-lg"
      >
        <span className={`icon text-[20px] shrink-0 answer-icon-${(data?.mode ?? 'Clear').toLowerCase()}`} aria-hidden="true">{icon}</span>
        <span className="text-label-md font-semibold text-ink leading-tight min-w-0">{line}</span>
      </motion.div>
    </AnimatePresence>
  )
}

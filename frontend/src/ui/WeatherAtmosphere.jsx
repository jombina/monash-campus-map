import { AnimatePresence, motion } from 'motion/react'

// Screen-space weather layers over the map: heat shimmer in Hot (the warm
// tint and rain streaks already live in App), plus a short wipe on every
// weather change. CSS-only animation so it stays cheap on phones.
export default function WeatherAtmosphere({ weather }) {
  return (
    <AnimatePresence>
      {weather === 'Hot' && (
        <motion.div
          key="heat"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          className="heat-shimmer pointer-events-none absolute inset-0"
          aria-hidden="true"
        />
      )}
    </AnimatePresence>
  )
}

import { AnimatePresence, motion } from 'motion/react'
import { AnswerContent } from './AnswerLine.jsx'
import { press } from './motion/presets.js'

const swap = { type: 'spring', duration: 0.38, bounce: 0.25 }
const line = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: swap }

// One card under the top bar: next class (course · place), when to leave,
// and the weather answer. Tapping it routes to that class. With no class
// it is just the answer line; with neither it is not shown.
export default function NextUpCard({ lines, answer, weather, liveLine, onOpen }) {
  const third = answer ? <AnswerContent answer={answer} weather={weather} /> : liveLine ? <LiveLine text={liveLine} /> : null
  if (!lines && !third) return null
  const Tag = lines ? motion.button : motion.div
  return (
    <Tag
      {...(lines ? { ...press, type: 'button', onClick: onOpen, 'aria-label': `Next up: ${lines.title}, ${lines.when}` } : {})}
      layout
      transition={swap}
      className="next-up w-full min-h-[var(--spacing-touch)] px-gutter-md py-gutter-sm flex flex-col gap-[2px] text-left overflow-hidden"
    >
      {lines && (
        <>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={lines.title} {...line} className="text-label-lg font-semibold text-ink truncate">{lines.title}</motion.span>
          </AnimatePresence>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={lines.when} {...line} className={`text-label-md font-semibold tabular-nums whitespace-nowrap ${lines.urgent ? 'text-coral-ink' : 'text-ink-2'}`}>{lines.when}</motion.span>
          </AnimatePresence>
        </>
      )}
      {third && <span role="status" aria-live="polite" className="block">{third}</span>}
    </Tag>
  )
}

function LiveLine({ text }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span key={text} {...line} className="flex items-center gap-gutter-icon min-w-0">
        <span className="icon text-[20px] shrink-0 text-periwinkle-deep" aria-hidden="true">partly_cloudy_day</span>
        <span className="text-label-md font-semibold text-ink leading-snug">{text}</span>
      </motion.span>
    </AnimatePresence>
  )
}

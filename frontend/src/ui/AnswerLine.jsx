import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useCountTo } from './motion/useCountTo.js'

const ICON = { Clear: 'wb_sunny', Rain: 'rainy', Haze: 'mist', Hot: 'thermostat' }
const swap = { type: 'spring', duration: 0.38, bounce: 0.3 }

// One plain answer under the top bar. On a weather change it springs out
// and in, and the open-air metres count from the old value to the new one.
export default function AnswerLine({ answer, weather }) {
  // Previous metres kept in state (derived during render) so the count
  // starts from what was on screen.
  const [span, setSpan] = useState({ from: answer.metres, to: answer.metres })
  if (span.to !== answer.metres) setSpan({ from: span.to, to: answer.metres })
  const from = span.to !== answer.metres ? span.to : span.from
  return (
    <div className="answer-line w-full min-h-[var(--spacing-touch)] px-gutter-md py-gutter-xs flex items-center overflow-hidden" role="status" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={weather}
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.98 }}
          transition={swap}
          className="flex items-center gap-gutter-icon min-w-0"
        >
          <span className={`icon text-[20px] shrink-0 answer-icon-${(weather ?? 'Clear').toLowerCase()}`} aria-hidden="true">{ICON[weather] ?? ICON.Clear}</span>
          <span className="text-label-md font-semibold text-ink leading-snug">
            {answer.before}
            <Metres from={from} to={answer.metres} />
            {answer.after}
          </span>
        </motion.span>
      </AnimatePresence>
    </div>
  )
}

function Metres({ from, to }) {
  const value = useCountTo(from, to, to)
  return <span className="tabular-nums">{Math.round(value)}</span>
}

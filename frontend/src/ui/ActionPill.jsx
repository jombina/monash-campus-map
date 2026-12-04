import { motion } from 'motion/react'
import { press } from './motion/presets.js'

// Floating pill: Snap and Ask as 60px buttons in one glass pill.
export default function ActionPill({ onSnap, onAsk, busy, listening }) {
  return (
    <div className="pill-enter flex justify-center px-gutter-lg pb-[calc(var(--spacing-gutter-md)+env(safe-area-inset-bottom))]">
      <div className="glass-strong rounded-full p-gutter-xs flex items-center gap-gutter-sm">
        <motion.button
          {...press}
          type="button"
          onClick={onSnap}
          disabled={!!busy}
          aria-label="Snap timetable or location"
          aria-busy={busy === 'snap'}
          className="glass-coral h-[60px] pl-gutter-md pr-gutter-lg rounded-full flex items-center gap-gutter-xs text-ink disabled:opacity-60"
        >
          <span className="icon text-[24px]" aria-hidden="true">photo_camera</span>
          <span className="text-label-lg font-extrabold">Snap</span>
        </motion.button>
        <motion.button
          {...press}
          type="button"
          onClick={onAsk}
          disabled={!!busy}
          aria-label="Ask voice assistant"
          aria-busy={busy === 'ask'}
          className="relative bg-periwinkle-deep h-[60px] pl-gutter-md pr-gutter-lg rounded-full flex items-center gap-gutter-xs text-white disabled:opacity-60 shadow-[0_8px_22px_rgba(61,92,224,.35)]"
        >
          {listening && <span className="ask-wave-ring absolute inset-0 rounded-full border-2 border-periwinkle pointer-events-none" aria-hidden="true" />}
          <span className="icon text-[24px]" aria-hidden="true">mic</span>
          <span className="text-label-lg font-extrabold">Ask</span>
        </motion.button>
      </div>
    </div>
  )
}

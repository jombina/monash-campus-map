import { motion } from 'motion/react'
import { MODES } from '../state/mode.js'
import { press, staggerItem, staggerList } from '../ui/motion/presets.js'
import { APP_NAME } from '../config.js'

// First open: exactly two choices. Demo mode is the larger primary card.
export default function EntryScreen({ onChoose }) {
  return (
    <section aria-label="Choose a mode" className="entry h-full w-full max-w-[390px] mx-auto flex flex-col px-sheet-side pt-[18vh] pb-[calc(var(--spacing-gutter-xl)+env(safe-area-inset-bottom))]">
      <motion.div variants={staggerList} initial="hidden" animate="show" className="flex flex-col gap-sheet-group flex-1">
        <motion.div variants={staggerItem} className="flex items-center gap-gutter-icon mb-gutter-xl">
          <span className="icon text-[32px] text-ink" aria-hidden="true">beach_access</span>
          <h1 className="text-[28px] leading-[34px] font-semibold tracking-tight text-ink">{APP_NAME}</h1>
        </motion.div>
        <ModeCard mode={MODES.demo} primary onChoose={onChoose} />
        <ModeCard mode={MODES.user} onChoose={onChoose} />
      </motion.div>
    </section>
  )
}

function ModeCard({ mode, primary, onChoose }) {
  return (
    <motion.button
      {...press}
      variants={staggerItem}
      type="button"
      onClick={() => onChoose(mode.id)}
      className={`mode-card ${primary ? 'mode-card-primary min-h-[168px]' : 'min-h-[88px]'} w-full text-left px-gutter-xl py-gutter-lg flex ${primary ? 'flex-col justify-between' : 'items-center'} gap-gutter-icon`}
    >
      <span className={`icon ${primary ? 'text-[32px]' : 'text-[24px]'} shrink-0`} aria-hidden="true">{mode.icon}</span>
      <span className="flex flex-col">
        <span className={`${primary ? 'text-[22px] leading-[28px]' : 'text-title-md'} font-semibold`}>{mode.title}</span>
        <span className="mode-card-sub text-sheet-secondary font-normal">{mode.subtitle}</span>
      </span>
    </motion.button>
  )
}

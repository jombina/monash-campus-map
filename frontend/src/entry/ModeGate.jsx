import { AnimatePresence, motion } from 'motion/react'
import App from '../App.jsx'
import EntryScreen from './EntryScreen.jsx'
import { MODES } from '../state/mode.js'
import { useMode } from '../state/useMode.js'

const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.28, ease: 'easeOut' } }

// Shell: entry screen until a mode is chosen, then the app. Switching mode
// cross-fades and remounts the app, so each mode starts clean.
export default function ModeGate() {
  const { mode, choose, switchMode } = useMode()
  return (
    <AnimatePresence mode="wait">
      <motion.div key={mode ?? 'entry'} {...fade} className="h-full w-full">
        {mode ? <App mode={MODES[mode]} onSwitchMode={switchMode} /> : <EntryScreen onChoose={choose} />}
      </motion.div>
    </AnimatePresence>
  )
}

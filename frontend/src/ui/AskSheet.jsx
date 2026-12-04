import { useEffect, useState } from 'react'
import Sheet from './Sheet.jsx'

const SUGGESTIONS = ['Hujan, how to go Library tak basah?', 'Fastest way to Aud 2?', 'Where can I print near B4?']

// Ask sheet: listening (waveform), thinking (agent step chips from trace,
// 150ms apart), answer card + one-tap Manglish question chips.
export default function AskSheet({ phase, answer, chips, onDone, onAskText, onClose }) {
  const [visibleChips, setVisibleChips] = useState(0)

  // Chips appear one by one, 150ms apart, while the agent thinks.
  useEffect(() => {
    if (phase !== 'thinking' || !chips?.length) return undefined
    const timers = chips.map((_, i) => setTimeout(() => setVisibleChips(i + 1), 150 * (i + 1)))
    return () => {
      setVisibleChips(0)
      timers.forEach(clearTimeout)
    }
  }, [phase, chips])

  useEffect(() => {
    if (phase === 'listening') {
      // auto-record: simulate a voice hold; real capture ends on onDone
      const t = setTimeout(() => onDone?.(), 2500)
      return () => clearTimeout(t)
    }
    return undefined
  }, [phase, onDone])

  return (
    <Sheet label="Ask assistant">
      <div className="flex items-center justify-between">
        <span className="text-title-md font-extrabold text-ink">Ask</span>
        <button type="button" onClick={onClose} className="btn-spring w-9 h-9 rounded-full bg-white/90 border border-white flex items-center justify-center text-ink-2" aria-label="Close ask sheet">
          <span className="icon text-[18px]" aria-hidden="true">close</span>
        </button>
      </div>

      {phase === 'listening' && (
        <>
          <div className="flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-xs h-7 px-gutter-md rounded-full bg-coral/20">
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className={`w-1 rounded-full bg-coral-ink wave-bar wave-bar-${i + 1}`} style={{ height: `${[16, 24, 20, 24, 16][i]}px` }} />
              ))}
            </div>
            <span className="text-label-sm font-semibold text-coral-ink">Listening...</span>
          </div>
          <div className="rounded-lg bg-white/90 border border-periwinkle/50 p-gutter-md">
            <p className="text-title-md font-extrabold text-ink">Say it in any rojak — "Hujan, how to go Library tak basah?"</p>
          </div>
        </>
      )}

      {phase === 'thinking' && (
        <>
          <p className="text-label-md font-semibold text-ink-2">Checking campus route...</p>
          <div className="flex items-center gap-gutter-xs flex-wrap">
            {(chips ?? []).slice(0, visibleChips).map((c, i) => (
              <span key={c} className={`agent-chip inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full ${i % 3 === 2 ? 'bg-mint' : 'bg-lavender'} text-ink text-label-md font-semibold`} style={{ animationDelay: `${150 * i}ms` }}>
                <span className={`icon text-[15px] ${i % 3 === 2 ? 'text-success' : 'text-periwinkle-deep'}`} aria-hidden="true">
                  {['hearing', 'rainy', 'directions', 'auto_awesome'][i % 4]}
                </span>
                {c}
              </span>
            ))}
          </div>
        </>
      )}

      {phase === 'answer' && answer && (
        <>
          <div className="rounded-lg bg-white/90 border border-periwinkle/50 p-gutter-md flex items-center justify-between gap-gutter-sm">
            <div className="min-w-0">
              <p className="text-title-md font-extrabold text-ink">{answer.reply}</p>
              {answer.options && (
                <p className="text-label-sm font-semibold text-ink-2 mt-gutter-xs">
                  {answer.chosen === 'covered' ? 'Covered' : 'Fastest'} · {answer.options[answer.chosen]?.minutes ?? '?'} min
                  {answer.options[answer.chosen]?.via ? ` · ${answer.options[answer.chosen].via}` : ''}
                </p>
              )}
            </div>
            <button type="button" aria-label="Replay reply" className="btn-spring w-11 h-11 rounded-full bg-lavender text-ink flex items-center justify-center shrink-0">
              <span className="icon text-[20px]" aria-hidden="true">volume_up</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-gutter-xs">
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" onClick={() => onAskText(s)} className="btn-spring px-gutter-md py-gutter-xs rounded-full bg-lavender/80 text-label-sm font-semibold text-ink">
                {s}
              </button>
            ))}
          </div>
        </>
      )}
    </Sheet>
  )
}

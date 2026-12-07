import { useEffect, useState } from 'react'
import Sheet from './Sheet.jsx'
import { routeLabel } from './format/routeLabel.js'
import { afterSlowWait } from '../state/slowWait.js'

// Ask sheet: listening (waveform), thinking (agent step chips from trace,
// 150ms apart), answer card + one-tap Manglish question chips.
//
// phase 'type' (no speech support, or nothing heard) shows the text box +
// suggestion chips instead.
// suggestionsFirst puts the tap-to-try questions above the text box.
export default function AskSheet({ phase, heard, notice, answer, weather, chips, suggestions, suggestionsFirst = false, onAskText, onSendListening, talkLabel = null, onTalk, onClose }) {
  const [visibleChips, setVisibleChips] = useState(0)
  const [draft, setDraft] = useState('')
  const [slow, setSlow] = useState(false)
  const micPhase = phase

  useEffect(() => {
    if (phase !== 'thinking') return undefined
    const cancel = afterSlowWait(() => setSlow(true))
    return () => {
      cancel()
      setSlow(false)
    }
  }, [phase])

  // Chips appear one by one, 150ms apart, while the agent thinks.
  useEffect(() => {
    if (phase !== 'thinking' || !chips?.length) return undefined
    const timers = chips.map((_, i) => setTimeout(() => setVisibleChips(i + 1), 150 * (i + 1)))
    return () => {
      setVisibleChips(0)
      timers.forEach(clearTimeout)
    }
  }, [phase, chips])

  const submit = () => {
    const text = draft.trim()
    if (text) onAskText(text)
  }

  return (
    <Sheet label="Ask assistant">
      <div className="flex items-center justify-between">
        <span className="text-sheet-title font-extrabold text-ink">Ask</span>
        <button type="button" onClick={onClose} className="btn-spring w-11 h-11 rounded-full bg-white/90 border border-white flex items-center justify-center text-ink-2" aria-label="Close ask sheet">
          <span className="icon text-[20px]" aria-hidden="true">close</span>
        </button>
      </div>

      {micPhase === 'listening' && (
        <>
          <div className="flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-xs h-7 px-gutter-md rounded-full bg-coral/20">
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className={`w-1 rounded-full bg-coral-ink wave-bar wave-bar-${i + 1}`} style={{ height: `${[16, 24, 20, 24, 16][i]}px` }} />
              ))}
            </div>
            <div className="flex items-center gap-gutter-xs">
              <span className="text-label-md font-semibold text-ink-2">Listening...</span>
              <button type="button" onClick={onSendListening} aria-label="Send what was heard" className="btn-spring min-h-[44px] px-gutter-md rounded-full bg-coral text-white text-label-md font-semibold">
                Done
              </button>
            </div>
          </div>
          {notice && (
            <p data-testid="ask-notice" className="break-words text-label-sm font-semibold text-coral-ink">
              {notice}
            </p>
          )}
          <div data-guide="ask-input" className="rounded-lg bg-white/90 border border-periwinkle/50 p-gutter-md">
            {heard ? (
              <p
                data-testid="heard-text"
                className="heard-text text-sheet-title font-extrabold text-ink"
              >
                <span>
                  {heard}
                  <span className="heard-caret" aria-hidden="true" />
                </span>
              </p>
            ) : (
              <p className="text-sheet-title font-extrabold text-ink">Say it in any rojak — "Hujan, how to go Library tak basah?"</p>
            )}
          </div>
          <div className="flex flex-wrap gap-gutter-xs">
            {suggestions.map((q) => (
              <button key={q} type="button" onClick={() => onAskText(q)} className="btn-spring min-h-[44px] px-gutter-md rounded-full bg-lavender/80 text-label-md font-semibold text-ink">
                {q}
              </button>
            ))}
          </div>
        </>
      )}

      {micPhase === 'type' && (
        <>
          {talkLabel && (
            <button type="button" onClick={onTalk} className="btn-spring w-full min-h-[56px] rounded-full bg-coral text-white text-sheet-title font-extrabold flex items-center justify-center gap-gutter-xs">
              <span className="icon text-[24px]" aria-hidden="true">mic</span>
              {talkLabel}
            </button>
          )}
          {notice && (
            <p data-testid="ask-notice" className="break-words text-label-sm font-semibold text-coral-ink">
              {notice}
            </p>
          )}
          <AskTextBox draft={draft} setDraft={setDraft} onSubmit={submit} suggestions={suggestions} suggestionsFirst={suggestionsFirst} onAskText={onAskText} />
        </>
      )}

      {phase === 'thinking' && (
        <>
          <p className="text-label-md font-semibold text-ink-2">Checking campus route...</p>
          {slow && (
            <p data-testid="ask-still-thinking" className="text-label-sm font-semibold text-ink-2">
              Still thinking...
            </p>
          )}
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
              <p className="text-sheet-title font-extrabold text-ink">{answer.reply}</p>
              {answer.options && (
                <p className="text-label-sm font-semibold text-ink-2 mt-gutter-xs">
                  {routeLabel(answer.options[answer.chosen], weather)}
                  {answer.options[answer.chosen]?.via ? ` · ${typeof answer.options[answer.chosen].via === 'string' ? answer.options[answer.chosen].via : answer.options[answer.chosen].via?.name ?? ''}` : ''}
                </p>
              )}
            </div>
            <button type="button" aria-label="Replay reply" className="btn-spring w-11 h-11 rounded-full bg-lavender text-ink flex items-center justify-center shrink-0">
              <span className="icon text-[20px]" aria-hidden="true">volume_up</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-gutter-xs">
            {suggestions.map((s) => (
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

// Text input shown when there is no microphone (or as the rojak prompt box):
// type a question or tap a suggestion chip.
function AskTextBox({ draft, setDraft, onSubmit, suggestions, suggestionsFirst, onAskText }) {
  const chips = (
    <div className="flex flex-wrap gap-gutter-xs">
      {suggestions.map((s) => (
        <button key={s} type="button" onClick={() => onAskText(s)} className="btn-spring min-h-[44px] px-gutter-md py-gutter-xs rounded-full bg-lavender/80 text-label-sm font-semibold text-ink">
          {s}
        </button>
      ))}
    </div>
  )
  return (
    <>
      {suggestionsFirst && chips}
      <div data-guide="ask-input" className="rounded-lg bg-white/90 border border-periwinkle/50 p-gutter-md">
        <p className="text-sheet-title font-extrabold text-ink">Type it in any rojak — "Hujan, how to go Library tak basah?"</p>
        <div className="mt-gutter-sm flex items-center gap-gutter-xs">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onSubmit()}
            placeholder="Ask about a route..."
            aria-label="Ask a question"
            className="flex-1 min-w-0 rounded-full bg-lavender/60 px-gutter-md py-gutter-xs text-label-lg font-semibold text-ink outline-none focus:border-periwinkle border border-transparent"
          />
          <button
            type="button"
            onClick={onSubmit}
            disabled={!draft.trim()}
            aria-label="Send question"
            className={`btn-spring w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${draft.trim() ? 'bg-periwinkle-deep text-white' : 'bg-lavender/60 text-ink-2'}`}
          >
            <span className="icon text-[20px]" aria-hidden="true">send</span>
          </button>
        </div>
      </div>
      {!suggestionsFirst && chips}
    </>
  )
}

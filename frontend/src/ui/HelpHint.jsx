import { useEffect } from 'react'
import { hintBubble } from '../state/guideLayout.js'
import { useTargetRect } from './useTargetRect.js'

const HELP = 'button[aria-label="Show tips"]'
const PAD = 5

// First visit: dims the screen around the "?" button, pulses a ring on it and
// points at it with a bubble. Any tap elsewhere ends it; the "?" and the
// bubble open the card (the "?" does that itself).
export default function HelpHint({ onOpen, onDismiss }) {
  const rect = useTargetRect(HELP)

  useEffect(() => {
    const onTap = (e) => {
      if (!e.target.closest?.(`${HELP}, [data-help-bubble]`)) onDismiss()
    }
    document.addEventListener('pointerdown', onTap, true)
    return () => document.removeEventListener('pointerdown', onTap, true)
  }, [onDismiss])

  if (!rect) return null
  const bubble = hintBubble(rect, window.innerWidth)
  return (
    <div className="fixed inset-0 z-40 pointer-events-none" data-help-hint>
      <div
        aria-hidden="true"
        className="guide-spot hint-pulse absolute"
        style={{ top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }}
      />
      <button
        type="button"
        data-help-bubble
        onClick={onOpen}
        style={bubble}
        className="tour-card pointer-events-auto absolute px-gutter-md py-gutter-sm text-left text-label-md font-semibold text-ink"
      >
        Need help getting started? Jom see tips!
      </button>
    </div>
  )
}

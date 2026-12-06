// Where the coach card sits so it never covers the spotlighted control (pure).
// It goes on whichever side of the control has more room, with a gap between.
export const COACH_GAP = 14
export const COACH_ROOM = 150

export function coachSide(rect, viewportHeight) {
  if (!rect) return 'above'
  const below = viewportHeight - rect.bottom
  const above = rect.top
  if (below >= COACH_ROOM && above >= COACH_ROOM) return below > above ? 'below' : 'above'
  return below >= above ? 'below' : 'above'
}

// CSS offsets for the card: `top` when below the control, `bottom` when above.
export function coachOffset(rect, viewportHeight) {
  if (!rect) return { bottom: 16 }
  return coachSide(rect, viewportHeight) === 'below'
    ? { top: rect.bottom + COACH_GAP }
    : { bottom: viewportHeight - rect.top + COACH_GAP }
}

// First-visit bubble beside the "?" button: left of it, top-aligned, never
// wider than the room to its left, so it stays on screen on narrow phones.
export function hintBubble(rect, viewportWidth) {
  const right = viewportWidth - rect.left + 10
  const width = Math.min(210, rect.left - 10 - 8)
  return { top: rect.top, right, width }
}

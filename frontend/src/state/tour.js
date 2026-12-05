// Demo mode guided tour (pure): four hints, each pointing at one control.
// `target` is a CSS selector for the element to pulse; `closePanels` clears
// the open sheet so the hint never sits on top of it. `dock` keeps the card
// off its target and off the map: 'top' sits over the next-up card under
// the bar, 'bottom' just above the dock (used while the classes list is open).
export const TOUR_STEPS = [
  { id: 'compare', text: 'Hot at 2pm. Compare: 46 m in the sun vs 0 m covered.', target: '[aria-label="Compare routes"]', dock: 'top' },
  { id: 'weather', text: 'Clear = fastest way. Hot, rain or haze = least exposed way.', target: 'button[aria-label^="Weather:"]', dock: 'top' },
  { id: 'classes', text: 'Open your classes. Tap one to find the room.', target: 'header button[aria-expanded]', closePanels: true, dock: 'bottom' },
  { id: 'ask', text: 'Ask in Manglish, type or speak.', target: 'button[aria-label="Ask voice assistant"]', closePanels: true, dock: 'top' },
]

export const nextIndex = (i) => (i + 1 < TOUR_STEPS.length ? i + 1 : null)

// CSS position for the card: under the top bar, or above the bottom overlays.
export const cardPlacement = (dock, barBottom, bottomInset, gap = 8) => (dock === 'top' ? { top: barBottom + gap } : { bottom: bottomInset })

// Extra map padding while a card is shown, so the route stays clear of it.
export function tourInsets(dock, cardRect, insets, gap = 24) {
  if (!cardRect?.height) return insets
  if (dock === 'top') return { ...insets, top: Math.max(insets.top, Math.round(cardRect.bottom + gap / 2)) }
  return { ...insets, bottom: insets.bottom + cardRect.height + gap }
}

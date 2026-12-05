// Demo mode guided tour (pure): four hints, each pointing at one control.
// `target` is a CSS selector for the element to pulse; `closePanels` clears
// the open sheet so the hint never sits on top of it.
export const TOUR_STEPS = [
  { id: 'compare', text: 'Hot at 2pm. Compare: 46 m in the sun vs 0 m covered.', target: '[aria-label="Compare routes"]' },
  { id: 'weather', text: 'Tap the weather. Watch the route change.', target: 'button[aria-label^="Weather:"]' },
  { id: 'classes', text: 'Open your classes. Tap one to find the room.', target: 'header button[aria-expanded]', closePanels: true },
  { id: 'ask', text: 'Ask in Manglish, type or speak.', target: 'button[aria-label="Ask voice assistant"]', closePanels: true },
]

export const nextIndex = (i) => (i + 1 < TOUR_STEPS.length ? i + 1 : null)

// Card above a target in the lower half of the screen, below it otherwise.
export function cardPlacement(rect, viewportHeight, gap = 12) {
  if (!rect) return { top: viewportHeight / 3 }
  const lower = rect.top + rect.height / 2 > viewportHeight / 2
  return lower ? { bottom: viewportHeight - rect.top + gap } : { top: rect.bottom + gap }
}

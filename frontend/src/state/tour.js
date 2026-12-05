// Demo mode guided tour (pure): four hints, each pointing at one control.
// `target` is a CSS selector for the element to pulse; `closePanels` clears
// the open sheet so the hint never sits on top of it. The card always docks
// above the bottom sheet, leaving the next-up card's answer readable.
export const TOUR_STEPS = [
  { id: 'compare', text: 'Hot at 2pm. Compare: 46 m in the sun vs 0 m covered.', target: '[aria-label="Compare routes"]', advanceOn: 'routeChosen' },
  { id: 'weather', text: 'Clear = fastest way. Hot, rain or haze = least exposed way.', target: 'button[aria-label^="Weather:"]', advanceOn: 'weatherChanged' },
  { id: 'classes', text: 'Open your classes. Tap one to find the room.', target: 'header button[aria-expanded]', closePanels: true, advanceOn: 'classOpened' },
  { id: 'ask', text: 'Ask in Manglish, type or speak.', target: 'button[aria-label="Ask voice assistant"]', closePanels: true, advanceOn: 'askOpened' },
]

export const DEMO_TOUR = { steps: TOUR_STEPS, seenKey: 'naung.tourSeen' }

// User mode: three hints for a first-time student. `panels` lists the open
// sheets a hint may sit above; under any other it waits, so it never covers
// the next-up card, the route or the pins.
export const USER_TOUR = {
  seenKey: 'naung.userTourSeen',
  steps: [
    { id: 'timetable', text: 'Add your timetable: tap Snap for a photo, or paste the text.', target: 'button[aria-label="Snap timetable or location"]', panels: [null, 'snap'], advanceOn: 'timetableAdded' },
    { id: 'next-class', text: 'Your next class and leave-by time are at the top. Tap it.', target: 'button[aria-label^="Next up:"]', panels: [null], advanceOn: 'nextClassOpened' },
    { id: 'start', text: 'Pick a route to start walking.', target: '[aria-label="Compare routes"]', panels: ['route'], dock: 'bottom', advanceOn: 'routeChosen' },
  ],
}

export const visibleStep = (step, panel) => (step && (!step.panels || step.panels.includes(panel)) ? step : null)

// Each hint moves on by itself once the judge does what it asks. The
// weather hint waits for the re-route and recolour to play first.
export const SUCCESS_MS = 650
const AFTER_ACTION_MS = { weatherChanged: 1200 }
export const advanceDelay = (step, event) => (step?.advanceOn === event ? (AFTER_ACTION_MS[event] ?? 0) : null)

export const nextIndex = (i, total = TOUR_STEPS.length) => (i + 1 < total ? i + 1 : null)

// A `dock: 'bottom'` hint covers the Snap/Ask pill instead: with the route
// sheet open there is no room left on the map for a card.
// Otherwise the card sits just above the sheet, using most of the camera's own gap
// (`insets.bottom` includes it) so the map keeps as much room as possible.
const CARD_TUCK = 20
export const cardBottom = (bottomInset) => Math.max(0, bottomInset - CARD_TUCK)

// Bottom map padding while a card is shown, so the route stays clear of it.
export function tourInsets(cardRect, insets, gap = 12) {
  if (!cardRect?.height) return insets
  return { ...insets, bottom: cardBottom(insets.bottom) + cardRect.height + gap }
}

// Judge (demo) mode has no tour: it opens on a clean map and the help
// guide shows each feature step by step instead.
export const DEMO_TOUR = { steps: [], seenKey: 'naung.tourSeen' }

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

export const nextIndex = (i, total) => (i + 1 < total ? i + 1 : null)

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

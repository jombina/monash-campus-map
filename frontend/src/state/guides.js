// Guided walkthroughs (pure data), one per "What you can do" row. Every step
// is numbered on screen. `target` is a CSS selector (or a list, first match
// wins) for the real control to spotlight. `screen` is what must be on show
// for that control to exist; the runner only applies it when the control is
// missing, so a user who taps the control themselves is never disturbed.
// Tapping the spotlighted control also moves the guide on.
const SNAP = 'button[aria-label="Snap timetable or location"]'
const PHOTO = '[data-guide="snap-source"]'
const SOURCE_LINE = 'Take a Photo, or Upload a screenshot.'

const snapGuide = (tile, option, screen) => [
  { text: 'Tap Snap.', target: SNAP, screen: 'closed' },
  { text: `Tap ${option}.`, target: `[data-guide="snap-${tile}"]`, screen: 'snap:choose' },
  { text: SOURCE_LINE, target: PHOTO, screen },
]

export const GUIDES = {
  timetable: snapGuide('timetable', 'Timetable', 'snap:timetable'),
  locate: snapGuide('locate', 'Where I am', 'snap:locate'),
  event: snapGuide('event', 'Event poster', 'snap:event'),
  ask: [
    { text: 'Tap Ask.', target: 'button[aria-label="Ask voice assistant"]', screen: 'closed' },
    { text: 'Talk, or type it in. Manglish is fine.', target: '[data-guide="ask-input"]', screen: 'ask' },
  ],
  weather: [
    { text: 'Tap the weather chip to change the weather.', target: 'button[aria-label^="Weather:"]', screen: 'closed', act: 'weather' },
    {
      text: 'Now {weather}. The map colours, route and next class all changed at once.',
      target: ['[aria-label="Compare routes"]', 'button[aria-label^="Next up:"]', 'header'],
      screen: null,
      tap: false,
    },
  ],
}

export const guideSteps = (id) => GUIDES[id] ?? []

export const stepText = (step, { weather = 'Clear' } = {}) => step.text.replace('{weather}', weather)

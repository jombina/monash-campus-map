import { LIBRARY_L1, LIBRARY_L3, findPlace } from '../data/places.js'

// Pure: which Library routing point a walk to "Library" uses. Clear takes
// the Level 1 entrance (shortest way); Hot / Rain / Haze arrive on Level 3
// via the covered bridge. Unknown weather behaves like the covered cases.
export function libraryEntrance(weather) {
  return weather === 'Clear' ? LIBRARY_L1 : LIBRARY_L3
}

// The place object a routed walk actually uses: the Library swaps its
// entrance by weather; every other place routes by itself.
export function withLibraryEntrance(place, weather) {
  if (!place || place.fixedEntrance) return place
  if (place.id === LIBRARY_L3.id && weather === 'Clear') return LIBRARY_L1
  return place
}

// Pure: the place a walk should end at (or start from) once the weather has
// changed. Only the Library swaps; null when nothing needs to change.
export function reentrance(place, weather) {
  if (!place || place.fixedEntrance) return null
  if (place.id !== LIBRARY_L1.id && place.id !== LIBRARY_L3.id) return null
  const next = libraryEntrance(weather)
  return next.id === place.id ? null : next
}

// Pure: the place a route option uses for a Library end. Fastest is the
// plain walk to the Level 1 entrance; Covered arrives on Level 3 over the
// bridge. Same in every weather; other places route by themselves.
export function entranceFor(place, option) {
  if (!place || place.fixedEntrance) return place
  if (place.id !== LIBRARY_L1.id && place.id !== LIBRARY_L3.id) return place
  return option === 'fastest' ? LIBRARY_L1 : LIBRARY_L3
}

// Each option's endpoints for a walk between two asked places.
export function optionEnds(from, to) {
  const ends = (option) => ({ from: entranceFor(from, option), to: entranceFor(to, option) })
  return { fastest: ends('fastest'), covered: ends('covered') }
}

// The endpoints of the option on screen (Covered when chosen and present,
// otherwise Fastest, as the steps pick), falling back to the route's own.
export function chosenEnds(state) {
  const key = state.chosen === 'covered' && state.options?.covered ? 'covered' : 'fastest'
  return (state.options && state.ends?.[key]) || { from: state.from, to: state.to }
}

// A room/venue string from the next-up card becomes its display name, with
// the Library labelled by the entrance the weather routes to.
export function nextUpPlace(room, weather) {
  if (!room) return null
  const hit = findPlace(room)
  if (!hit) return room
  if (hit.id === LIBRARY_L3.id) return libraryEntrance(weather).name
  if (hit.id === LIBRARY_L1.id) return weather === 'Clear' ? hit.name : LIBRARY_L3.name
  return hit.name
}


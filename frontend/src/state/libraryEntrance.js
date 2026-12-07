import { LIBRARY_L1, LIBRARY_L3, findPlace } from '../data/places.js'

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

// A room/venue string from the next-up card becomes its display name; both
// Library entrances are "Library" in every weather.
export function nextUpPlace(room) {
  if (!room) return null
  const hit = findPlace(room)
  if (!hit) return room
  if (hit.id === LIBRARY_L1.id || hit.id === LIBRARY_L3.id) return LIBRARY_L3.name
  return hit.name
}

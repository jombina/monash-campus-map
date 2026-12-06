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

// True when the drawn route no longer ends where this weather would send the
// places the user asked for.
export function staleEntrance(asked, drawn, weather) {
  return ['from', 'to'].some((end) => withLibraryEntrance(asked[end], weather)?.id !== drawn[end]?.id)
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


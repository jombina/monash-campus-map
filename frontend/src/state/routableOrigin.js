import { nearestPlace } from '../data/places.js'

// Pure: a From the router can use. A place with an id routes as is; a
// position ("Your location") becomes the nearest mapped place; a bare label
// with neither falls back to the snapped origin the caller passes.
export function routableOrigin(place, snapOrigin) {
  if (!place) return null
  if (place.id) return place
  if (place.lat != null) return { ...nearestPlace(place.lat, place.lng), name: place.name, lat: place.lat, lng: place.lng }
  return snapOrigin() ?? null
}

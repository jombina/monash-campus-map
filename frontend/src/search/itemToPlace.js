import { findPlace, nearestPlace } from '../data/places.js'

// An Upcoming row (class or event) becomes a routable place: its own
// coordinates snapped onto the nearest mapped place, else a room/venue
// lookup in the place list.
export function itemToPlace(item) {
  const raw = item.raw ?? {}
  if (raw.lat) {
    const near = nearestPlace(raw.lat, raw.lng)
    return {
      ...near,
      name: raw.unitCode ?? raw.eventName ?? near.name,
      sub: item.roomLabel,
      lat: raw.lat,
      lng: raw.lng,
      level: raw.level ?? near.level,
      building: raw.building ?? near.building,
    }
  }
  return findPlace(raw.room ?? raw.venue ?? item.title)
}

import { findPlace, nearestPlace } from '../data/places.js'

// An Upcoming row (class or event) becomes a routable place: its room/venue
// in the place list first (a room code is exact), else its coordinates
// snapped onto the nearest mapped place.
export function itemToPlace(item) {
  const raw = item.raw ?? {}
  const named = findPlace(raw.room ?? raw.venue ?? '')
  if (named) return { ...named, name: raw.unitCode ?? raw.eventName ?? named.name, sub: item.roomLabel || named.sub }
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
  return findPlace(item.title)
}

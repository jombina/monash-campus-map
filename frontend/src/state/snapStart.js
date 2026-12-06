import { nearestPlace } from '../data/places.js'

// Pure: a placed photo becomes a named start. The backend describes the spot
// ("At Auditorium 2"); the app says where the user stands: "Outside Auditorium 2".
export function snapLabel(pos) {
  const near = pos?.lat != null ? nearestPlace(pos.lat, pos.lng) : null
  const raw = String(pos?.description ?? pos?.name ?? near?.name ?? '').replace(/^(at|near|outside)\s+/i, '').trim()
  return raw ? `Outside ${roomWord(raw)}` : null
}

// "room" belongs only before a room code ("room 6307", "room M6109");
// named places drop it ("room Auditorium 2" -> "Auditorium 2").
function roomWord(text) {
  const m = text.match(/^room\s+(.*)$/i)
  if (!m) return text
  return /^[A-Za-z]?\d/.test(m[1]) ? text : m[1]
}

// The From a placed photo routes from: its own coordinates, named by snapLabel.
export function snapStart(pos) {
  if (!pos) return null
  return { ...pos, id: undefined, name: snapLabel(pos) ?? 'Your location' }
}

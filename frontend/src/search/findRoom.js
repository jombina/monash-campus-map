import { parseRoomQuery } from './parseRoomQuery.js'

const ring = (f) => (f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : [f.geometry.coordinates])

function area(f) {
  const xs = ring(f).map((p) => p[0])
  const ys = ring(f).map((p) => p[1])
  return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys))
}

function centre(f) {
  const pts = ring(f)
  const [x, y] = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0])
  return { lat: y, lng: x }
}

const largest = (list) => list.reduce((best, f) => (!best || area(f) > area(best) ? f : best), null)

export function findRoom(rooms, text) {
  const query = parseRoomQuery(text)
  if (!query) return null
  const candidates = rooms.features.filter((f) => f.properties.kind === 'room')

  const match = query.code
    ? largest(candidates.filter((f) => f.properties.code.toUpperCase() === query.code))
    : largest(candidates.filter((f) => query.words.some((w) => `${f.properties.name ?? ''} ${f.properties.code}`.toLowerCase().includes(w))))
  if (!match) return null

  const { code, name, building, floor } = match.properties
  return { id: `room-${code}`, name: code, label: name, building, level: floor, ...centre(match) }
}

import { sampleRouteFor } from '../data/sampleRoutes.js'
import { places, findPlace } from '../data/places.js'
import { coveredWalkMinutes } from './leaveBy.js'

// The Demo mode landing (pure data): a hot afternoon walk from Auditorium 2
// to the Library on Level 3, using the bundled MazeMap route, plus a
// sample week whose three classes all have bundled routes from Aud 2.
export const SAMPLE_WEATHER = 'Hot'

const AUD2 = '1000776049'
const LIBRARY = '1000774330'
const byId = (id) => places.find((p) => p.id === id)

// [minutes from now (or null = tomorrow 10:00), unit, name, type, room]
const CLASSES = [
  [15, 'FIT1045', 'Introduction to Python', 'Study slot', 'Library'],
  [180, 'FIT2004', 'Algorithms and Data Structures', 'Workshop', '6307'],
  [null, 'FIT3165', 'Business Intelligence', 'Tutorial', 'Mind Link'],
]
const placeFor = (room) => places.find((p) => p.name === room || p.name.endsWith(` ${room}`))

const hhmm = (d) => d.toTimeString().slice(0, 5)

export function sampleTimetable(now = new Date()) {
  const items = CLASSES.map(([inMin, unitCode, unitName, type, room]) => {
    const start = new Date(now)
    if (inMin == null) {
      start.setDate(start.getDate() + 1)
      start.setHours(10, 0, 0, 0)
    } else {
      start.setTime(now.getTime() + inMin * 60000)
      start.setSeconds(0, 0)
    }
    const end = new Date(start.getTime() + 2 * 3600000)
    const p = placeFor(room)
    return {
      unitCode, unitName, type, room,
      day: start.toLocaleDateString('en-US', { weekday: 'long' }),
      startTime: hhmm(start), endTime: hhmm(end),
      start: start.toISOString(), end: end.toISOString(),
      building: p.building, level: p.level, lat: p.lat, lng: p.lng, resolved: true,
    }
  })
  return { items, nextClass: items[0], unresolved: [], trace: [], source: 'sample' }
}

export function sampleMoment(now = new Date()) {
  const r = sampleRouteFor(AUD2, LIBRARY)
  return {
    from: byId(AUD2),
    to: byId(LIBRARY),
    // Landing: Hot, so the covered card keeps its real covered option here.
    options: { fastest: r.fastest, covered: r.covered },
    timetable: sampleTimetable(now),
  }
}

// Which option the map draws for a weather: covered unless the sky is clear.
export const previewFor = (weather) => (weather === 'Clear' ? 'fastest' : 'covered')

// Covered walk minutes from Aud 2 to a class, from the bundled routes (Demo
// mode's stand-in for the live leave-by route call).
export function sampleWalkMinutes(item) {
  const to = findPlace(item?.raw?.room ?? item?.raw?.venue ?? '')
  const r = to ? sampleRouteFor(AUD2, to.id) : null
  return r ? coveredWalkMinutes(r.covered ?? r.fastest) : null
}

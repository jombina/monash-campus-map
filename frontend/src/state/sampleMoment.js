import sampleRoute from '../data/sampleRoute.json'
import { places } from '../data/places.js'
import { timetableFallback } from '../api/timetableClient.js'

// The Demo mode landing (pure data): a hot 2 pm walk from Auditorium 2 to
// the Library on Level 3, with the prepared MazeMap route (same shape as
// GET /route) so it never depends on a live call.
export const SAMPLE_WEATHER = 'Hot'

const byId = (id) => places.find((p) => p.id === String(id))

const NEXT_CLASS_IN_MIN = 15

// The sample week, with the next class moved to the Library 15 min from now
// so the chip, the list and Route compare all tell the same story.
export function sampleTimetable(to, now = new Date()) {
  const week = timetableFallback()
  const start = new Date(now.getTime() + NEXT_CLASS_IN_MIN * 60000)
  start.setSeconds(0, 0)
  const end = new Date(start.getTime() + 2 * 3600000)
  const hhmm = (d) => d.toTimeString().slice(0, 5)
  const next = {
    ...week.items[0],
    room: to.name,
    day: start.toLocaleDateString('en-US', { weekday: 'long' }),
    startTime: hhmm(start),
    endTime: hhmm(end),
    start: start.toISOString(),
    end: end.toISOString(),
    building: to.building,
    level: to.level,
    lat: to.lat,
    lng: to.lng,
  }
  const items = [next, ...week.items.slice(1)]
  return { ...week, items, nextClass: next }
}

export function sampleMoment(now = new Date()) {
  const to = byId(sampleRoute.preparedFor.to)
  return {
    from: byId(sampleRoute.preparedFor.from),
    to,
    options: { fastest: structuredClone(sampleRoute.fastest), covered: structuredClone(sampleRoute.covered) },
    timetable: sampleTimetable(to, now),
  }
}

// Which option the map draws for a weather: covered unless the sky is clear.
export const previewFor = (weather) => (weather === 'Clear' ? 'fastest' : 'covered')

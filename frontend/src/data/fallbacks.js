// Bundled answers shaped like the backend payloads. The snap, timetable and
// poster ones answer only the Snap samples, in Judge mode, with no server
// (see prepared/match.js). Routes are bundled in sampleRoutes.js.

import { places } from './places.js'
import { SAMPLE_POSTER_EVENTS } from './samplePoster.js'

const byId = (id) => places.find((p) => p.id === id)

// What the sample timetable screenshot placed you at: it is a timetable,
// not a room door, so the prepared answer is the canteen.
const CANTEEN_SPOT = {
  building: "6A",
  level: 1,
  lat: 3.06355,
  lng: 101.60032,
  description: "Canteen, Building 6A Level 1",
}

const snapAt = (spot) => ({
  position: { ...spot, source: "prepared" },
  candidates: [{ ...spot }],
  trace: [],
  source: "prepared",
})

export const preparedSnap = () => snapAt({ ...CANTEEN_SPOT, node: "canteen" })

// The Where I am sample: the Auditorium 2 entrance sign.
export const preparedAud2Snap = () => {
  const aud2 = byId("1000776049")
  return snapAt({ name: aud2.name, building: aud2.building, level: aud2.level, lat: aud2.lat, lng: aud2.lng, description: "Outside Auditorium 2 (Building 6A, Level 1)" })
}

// The class's next date: today while it has not ended yet, else next week.
const classDay = (now, weekday, endHour) => {
  const d = new Date(now)
  const ahead = (weekday - d.getDay() + 7) % 7
  const endedToday = ahead === 0 && d.getHours() >= endHour
  d.setDate(d.getDate() + (endedToday ? 7 : ahead))
  return d
}

const at = (day, hour) => {
  const d = new Date(day)
  d.setHours(hour, 0, 0, 0)
  return d.toISOString()
}

// The sample timetable screenshot, row by row: [unit, class, day, weekday,
// from, to, room as printed, place id].
const SAMPLE_WEEK = [
  ["FIT1045", "Lecture", "Monday", 1, 14, 16, "Auditorium 2", "1000776049"],
  ["FIT1045", "Study slot", "Monday", 1, 16, 18, "Library L3", "1000774330"],
  ["FIT1047", "Tutorial", "Tuesday", 2, 8, 10, "6307", "1000776134"],
  ["FIT1050", "Applied", "Wednesday", 3, 10, 12, "6304", "1000776137"],
  ["MAT1830", "Lecture", "Thursday", 4, 13, 15, "4108", "1000773265"],
]

export const preparedTimetable = (now = new Date()) => {
  const items = SAMPLE_WEEK.map(([unitCode, type, day, weekday, from, to, room, placeId]) => {
    const p = byId(placeId)
    const hh = (h) => String(h).padStart(2, "0")
    return {
      unitCode, unitName: type, type, room, day, placeId,
      startTime: `${hh(from)}:00`, endTime: `${hh(to)}:00`,
      start: at(classDay(now, weekday, to), from), end: at(classDay(now, weekday, to), to),
      building: p.building, level: p.level, lat: p.lat, lng: p.lng, resolved: true,
    }
  })
  const nextClass = items.toSorted((a, b) => a.start.localeCompare(b.start))[0]
  return { items, nextClass, unresolved: [], unread: [], trace: [], needsClarification: false, source: "prepared" }
}

// The sample poster's sessions, placed (same shape as POST /event).
export const preparedPoster = () => ({
  items: SAMPLE_POSTER_EVENTS.map((e) => {
    const p = byId(e.placeId)
    return { ...e, resolved: true, building: p.building, level: p.level, lat: p.lat, lng: p.lng }
  }),
  unresolved: [],
  trace: [],
  source: "prepared",
})

// Demo mode's campus event pins when the events list is empty or unreachable.
export const fallbackEvents = () => {
  const friday = new Date()
  friday.setDate(friday.getDate() + ((4 - friday.getDay() + 7) % 7 || 7))
  return [
    {
      eventName: "AI Study Jam",
      venue: "Auditorium 2",
      date: friday.toISOString().slice(0, 10),
      time: "15:30",
      organizer: "Monash AI Club",
      resolved: true,
      building: "6A",
      level: 1,
      lat: 3.064172,
      lng: 101.599959,
    },
  ]
}

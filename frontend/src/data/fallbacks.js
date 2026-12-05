// Bundled answers shaped like the backend payloads. The snap and timetable
// ones answer only the sample screenshot, in Demo mode, with no server
// (see prepared/match.js). Routes are bundled in sampleRoutes.js.

const CANTEEN_SPOT = {
  building: "6A",
  level: 1,
  lat: 3.06355,
  lng: 101.60032,
  description: "Canteen, Building 6A Level 1",
}

export const preparedSnap = () => ({
  position: { ...CANTEEN_SPOT, source: "prepared", node: "canteen" },
  candidates: [{ ...CANTEEN_SPOT }],
  trace: [],
  source: "prepared",
})

const nextOn = (now, weekday, hour) => {
  const d = new Date(now)
  d.setDate(d.getDate() + ((weekday - d.getDay() + 7) % 7 || 7))
  d.setHours(hour, 0, 0, 0)
  return d.toISOString()
}

export const preparedTimetable = (now = new Date()) => {
  const cls = (unitCode, type, room, day, weekday, from, to, lat, lng) => ({
    unitCode, unitName: type, type, room, day,
    startTime: `${from}:00`, endTime: `${to}:00`,
    start: nextOn(now, weekday, from), end: nextOn(now, weekday, to),
    building: "6A", level: 3, lat, lng, resolved: true,
  })
  const items = [
    cls("FIT1045", "Lecture", "6307", "Monday", 1, 11, 13, 3.063802, 101.600332),
    cls("FIT1050", "Tutorial", "6304", "Tuesday", 2, 14, 16, 3.063775, 101.600251),
  ]
  const nextClass = items.toSorted((a, b) => a.start.localeCompare(b.start))[0]
  return { items, nextClass, unresolved: [], trace: [], needsClarification: false, source: "prepared" }
}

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

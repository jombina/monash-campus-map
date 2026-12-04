// Prepared fallback responses shaped exactly like the backend payloads, used
// when a live call fails so the flow never gets stuck (including success
// states). Routes are never prepared: they always come from GET /route.


export const fallbackSnap = {
  position: {
    source: "landmark",
    confidence: 0.9,
    node: "canteen",
    roomId: null,
    building: "6A",
    level: 1,
    lat: 3.06355,
    lng: 101.60032,
    description: "Canteen, Building 6A Level 1",
  },
  candidates: [
    {
      building: "6A",
      level: 1,
      lat: 3.06355,
      lng: 101.60032,
      description: "Canteen, Building 6A Level 1",
    },
    {
      building: "6A",
      level: 1,
      lat: 3.063761,
      lng: 101.600249,
      description: "L1 corridor outside 6101",
    },
    {
      building: "6A",
      level: 3,
      lat: 3.063802,
      lng: 101.600332,
      description: "Room 6307, Building 6A Level 3",
    },
  ],
  seen: {},
  trace: [{ step: "fallback", reason: "backend-unreachable", ms: 0 }],
}

export const fallbackTimetable = (now = new Date()) => {
  const day = (offset, hour) => {
    const d = new Date(now)
    d.setDate(d.getDate() + offset)
    d.setHours(hour, 0, 0, 0)
    return d.toISOString()
  }
  const classes = [
    { unitCode: "FIT2004", unitName: "Algorithms and Data Structures", type: "Workshop", room: "6304", day: "Monday", startTime: "14:00", endTime: "16:00", start: day(0, 14), end: day(0, 16), building: "6A", level: 3, lat: 3.063775, lng: 101.600251, resolved: true },
    { unitCode: "FIT1058", unitName: "Applied Statistics", type: "Lecture", room: "Aud 2", day: "Tuesday", startTime: "10:00", endTime: "12:00", start: day(1, 10), end: day(1, 12), building: "6A", level: 1, lat: 3.064172, lng: 101.599959, resolved: true },
    { unitCode: "FIT3165", unitName: "Business Intelligence", type: "Tutorial", room: "6307", day: "Wednesday", startTime: "16:00", endTime: "17:00", start: day(2, 16), end: day(2, 17), building: "6A", level: 3, lat: 3.063802, lng: 101.600332, resolved: true },
  ]
  return {
    items: classes,
    nextClass: classes[0],
    unresolved: [],
    trace: [{ step: "fallback", reason: "backend-unreachable", ms: 0 }],
    source: "fallback",
  }
}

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

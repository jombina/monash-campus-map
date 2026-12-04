// Prepared fallback responses shaped exactly like the backend payloads, used
// when a live call fails so the flow never gets stuck (including success
// states). MazeMap route geometry here is hand-traced over the real campus.

const AUD2 = { lat: 3.064172, lng: 101.599959, level: 1, building: "B6A" }
const R6307 = { lat: 3.063802, lng: 101.600332, level: 3, building: "B6A" }
const LIB = { lat: 3.064174, lng: 101.600347, level: 3, building: "B7" }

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

// Prepared /ask answer, same shape as the backend's /ask payload (full route
// options with segments + from/to endpoints) — used when the live call
// fails, so the route still draws on the map. A factory so it can reuse the
// prepared /route fallback declared below.
export const fallbackAsk = () => {
  const route = fallbackRoutes["1000776049|1000774330"]
  return {
    reply: "Take the Level 3 covered bridge to the Library, 4 minutes, you'll stay dry. Jom!",
    chosen: "covered",
    options: { fastest: route.fastest, covered: route.covered },
    from: { placeId: "1000776049", name: "Auditorium 2", lat: AUD2.lat, lon: AUD2.lng, z: "1" },
    to: { placeId: "1000774330", name: "Library Learning & Commons", lat: LIB.lat, lon: LIB.lng, z: "3" },
    weather: { forecast: { condition: "rain", text: "Afternoon thunderstorms" } },
    audioUrl: null,
    fallback: true,
    trace: [{ step: "fallback", reason: "backend-unreachable", ms: 0 }],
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

// GET /route fallbacks keyed by "from|to" place ids.
export const fallbackRoutes = {
  "1000776049|1000776134": {
    from: AUD2,
    to: R6307,
    source: "fallback",
    fastest: {
      type: "fastest",
      minutes: 3,
      totalMetres: 190,
      openMetres: 80,
      indoorMetres: 110,
      coveredMetres: 0,
      floors: [1, 3],
      via: null,
      segments: [
        { coords: [[101.599959, 3.064172], [101.60005, 3.06405]], metres: 30, seconds: 36, floor: 1, indoor: false },
        { coords: [[101.60005, 3.06405], [101.6002, 3.06395]], metres: 30, seconds: 39, floor: 1, indoor: false },
        { coords: [[101.6002, 3.06395], [101.600332, 3.063802]], metres: 130, seconds: 165, floor: 1, indoor: false },
      ],
    },
    covered: {
      type: "covered",
      minutes: 4,
      totalMetres: 230,
      openMetres: 0,
      indoorMetres: 230,
      coveredMetres: 230,
      floors: [1, 3],
      via: { name: "B6A–B7 Level 3 bridge" },
      segments: [
        { coords: [[101.599959, 3.064172], [101.60005, 3.06405]], metres: 30, seconds: 36, floor: 1, indoor: true },
        { coords: [[101.60005, 3.06405], [101.60008, 3.06396]], metres: 15, seconds: 19, floor: 1, indoor: true },
        { coords: [[101.60008, 3.06396], [101.600302, 3.063922]], metres: 25, seconds: 32, floor: 1, indoor: true },
        // lift to Level 3
        { coords: [[101.600302, 3.063922], [101.600302, 3.063922]], metres: 0, seconds: 30, floor: 3, indoor: true, lift: true },
        { coords: [[101.600302, 3.063922], [101.600332, 3.063802]], metres: 40, seconds: 51, floor: 3, indoor: true },
      ],
    },
  },
  "1000776049|1000774330": {
    from: AUD2,
    to: LIB,
    source: "fallback",
    fastest: {
      type: "fastest",
      minutes: 3,
      totalMetres: 210,
      openMetres: 210,
      indoorMetres: 0,
      coveredMetres: 0,
      floors: [1, 3],
      via: null,
      segments: [
        { coords: [[101.599959, 3.064172], [101.60015, 3.064174]], metres: 110, seconds: 140, floor: 1, indoor: false },
        { coords: [[101.60015, 3.064174], [101.600347, 3.064174]], metres: 100, seconds: 128, floor: 1, indoor: false },
      ],
    },
    covered: {
      type: "covered",
      minutes: 4,
      totalMetres: 250,
      openMetres: 20,
      indoorMetres: 230,
      coveredMetres: 230,
      floors: [1, 3],
      via: { name: "B6A–B7 Level 3 bridge" },
      segments: [
        { coords: [[101.599959, 3.064172], [101.600302, 3.063922]], metres: 60, seconds: 77, floor: 1, indoor: true },
        { coords: [[101.600302, 3.063922], [101.600302, 3.063922]], metres: 0, seconds: 30, floor: 3, indoor: true, lift: true },
        { coords: [[101.600302, 3.063922], [101.600502, 3.063922]], metres: 22, seconds: 29, floor: 3, indoor: false, covered: true },
        { coords: [[101.600502, 3.063922], [101.600347, 3.064174]], metres: 40, seconds: 51, floor: 3, indoor: true },
      ],
    },
  },
}

export { AUD2, R6307, LIB }

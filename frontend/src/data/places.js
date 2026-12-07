// Mapped places only: every entry carries the MazeMap POI id used for
// GET /route (from/to place ids), so From/To search always routes real.
export const places = [
  { id: "1000776049", name: "Auditorium 2", sub: "B6A · Level 1", lat: 3.064172, lng: 101.599959, level: 1, building: "B6A" },
  { id: "1000774330", name: "Library", sub: "B7 · Level 3", lat: 3.064174, lng: 101.600347, level: 3, building: "B7" },
  { id: "1000775194", name: "Auditorium 1", sub: "B5 · Level 1", lat: 3.064081, lng: 101.600815, level: 1, building: "B5" },
  { id: "1000776134", name: "Room 6307", sub: "B6A · Level 3", lat: 3.063802, lng: 101.600332, level: 3, building: "B6A" },
  { id: "1000776026", name: "ALC 6103", sub: "B6A · Level 1", lat: 3.06393675, lng: 101.60010926, level: 1, building: "B6A" },
  { id: "1000776137", name: "Room 6304", sub: "B6A · Level 3", lat: 3.063775, lng: 101.600251, level: 3, building: "B6A" },
  { id: "1000776533", name: "Mind Link", sub: "Link Deck · Level 4", lat: 3.063266, lng: 101.600561, level: 4, building: "Link Deck" },
  { id: "1000773265", name: "Lecture Theatre 4108", sub: "B4 · Level 1", lat: 3.063759, lng: 101.601188, level: 1, building: "B4" },
  { id: "1000772258", name: "MMDAC Exam Hall", sub: "B9 · Level 6", lat: 3.064424, lng: 101.600603, level: 6, building: "B9", codes: ["9608"] },
  { id: "1000774027", name: "Active Learning Classroom", sub: "B9 · Level 4", lat: 3.064085, lng: 101.600608, level: 4, building: "B9" },
  { id: "1001017082", name: "Health & Wellness Centre", sub: "B3 · Level 1", lat: 3.064522, lng: 101.601174, level: 1, building: "B3" },
  { id: "1000770864", name: "Badminton Court", sub: "Sports Centre · Level 1", lat: 3.064977, lng: 101.599927, level: 1, building: "MSC" },
  { id: "1001888933", name: "Sports Field", sub: "Outdoor", lat: 3.064707, lng: 101.599799, level: 1, building: null },
  { id: "1001888932", name: "Multi-Purpose Court", sub: "Outdoor", lat: 3.064374, lng: 101.599539, level: 1, building: null },
  { id: "1222980", name: "Western Car Park", sub: "Outdoor", lat: 3.064122, lng: 101.598288, level: 1, building: null },
  { id: "1001888937", name: "Guard House", sub: "Outdoor", lat: 3.064866, lng: 101.600948, level: 1, building: "Outdoor" },
  { id: "1222981", name: "Northern Car Park", sub: "Outdoor", lat: 3.063996, lng: 101.601504, level: 1, building: null },
]

// The two Library routing points: Level 3 at the top of the B6A–B7 bridge,
// and the Level 1 street entrance. Both carry MazeMap POI ids.
export const LIBRARY_L3 = { id: "1000774330", name: "Library", sub: "B7 · Level 3", lat: 3.064174, lng: 101.600347, level: 3, building: "B7" }
export const LIBRARY_L1 = { id: "1000774553", name: "Library entrance", sub: "B7 · Level 1", lat: 3.064201, lng: 101.600582, level: 1, building: "B7" }

// Canteen: routes via its MazeMap room (6106, B6A Level 1), but shows
// "Canteen · B6A · L1" — never its room number.
export const CANTEEN = { id: "1000776043", name: "Canteen", sub: "B6A · Level 1", lat: 3.063593, lng: 101.600349, level: 1, building: "B6A" }

// The seven places Demo mode routes offline between (Canteen included),
// in place-list order.
export const DEMO_PLACES = [...places, CANTEEN].filter((p) =>
  [
    "1000776049", // Auditorium 2
    "1000774330", // Library
    "1000776134", // Room 6307
    "1000776137", // Room 6304
    "1000776533", // Mind Link
    "1000773265", // Lecture Theatre 4108
    "1000776043", // Canteen
  ].includes(p.id),
)

export const findPlace = (text) => {
  const q = (text || "").trim().toLowerCase()
  if (!q) return null
  const all = [...places, LIBRARY_L1, CANTEEN]
  return (
    all.find((p) => p.name.toLowerCase() === q) ??
    all.find((p) => p.name.toLowerCase().includes(q) || p.sub.toLowerCase().includes(q)) ??
    null
  )
}

// Nearest routable place (MazeMap POI id) to a snapped position, so the
// snap flow can still use real /route calls.
export const nearestPlace = (lat, lng) => {
  let best = null
  let bestD = Infinity
  for (const p of places) {
    const d = (p.lat - lat) ** 2 + (p.lng - lng) ** 2
    if (d < bestD) {
      bestD = d
      best = p
    }
  }
  return best
}

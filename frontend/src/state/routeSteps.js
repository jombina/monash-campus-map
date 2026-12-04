// Pure helpers: turn a /route option (fastest or covered) into numbered
// walk steps and a flat path with per-step geometry for the map.

const mBetween = (a, b) =>
  Math.hypot((b.lat - a.lat) * 111320, (b.lng - a.lng) * 111320 * Math.cos((3.064 * Math.PI) / 180))

const midCoord = (coords) => {
  if (!coords?.length) return null
  const [lng, lat] = coords[Math.floor(coords.length / 2)]
  return { lat, lng }
}

// Steps follow the Stitch step sheet: leave -> floor change -> bridge ->
// open stretch -> arrive. Each step keeps the path points it covers so the
// map can grey out done steps and glow the current one.
export function buildSteps(option, fromPlace, toPlace) {
  if (!option) return []
  const segments = option.segments ?? []
  const flat = []
  const steps = []

  const push = (step) => steps.push(step)

  push({
    icon: 'door_front',
    title: `Leave ${fromPlace?.name ?? 'your spot'}`,
    chip: fromPlace?.level != null ? `L${fromPlace.level}` : null,
    chipBg: 'mint',
  })

  let coveredSeg = null
  let openMetres = 0
  for (const seg of segments) {
    const isBridge = seg.covered && !seg.indoor
    if (isBridge) coveredSeg = seg
    if (!seg.indoor && !seg.covered) openMetres += seg.metres ?? 0
  }

  const floors = option.floors ?? []
  const fromLevel = fromPlace?.level ?? floors[0]
  const toLevel = toPlace?.level ?? floors.at(-1)
  if (toLevel != null && fromLevel != null && toLevel !== fromLevel) {
    push({
      icon: 'elevator',
      title: `Take the lift to Level ${toLevel}`,
      chip: `Lv ${toLevel}`,
      chipBg: 'lavender',
    })
  }

  if (coveredSeg) {
    push({
      icon: 'bridge',
      title: 'Cross the covered bridge',
      chip: `Bridge L${coveredSeg.floor ?? fromLevel}`,
      chipBg: 'mint',
      point: midCoord(coveredSeg.coords),
      covered: true,
    })
  }

  if (openMetres > 1) {
    push({
      icon: 'directions_walk',
      title: `Walk ${Math.round(openMetres)} m in the open`,
      chip: `${Math.round(openMetres)} m`,
      chipBg: 'coral',
    })
  }

  push({
    icon: toPlace?.building ? 'meeting_room' : 'place',
    title: `Arrive at ${toPlace?.name ?? 'your destination'}`,
    chip: toPlace?.sub ?? null,
    chipBg: 'lavender',
  })

  // Assign path points to steps: bridge steps get their own geometry, the
  // rest share the full path in order (first half to early steps, second
  // half to the arrival).
  let segIndex = 0
  for (const seg of segments) {
    for (const coord of seg.coords) {
      flat.push({ lat: coord[1], lng: coord[0], floor: seg.floor, covered: !!seg.covered || !!seg.indoor, segIndex })
    }
    segIndex++
  }
  if (flat.length < 2 && fromPlace && toPlace) {
    flat.push({ lat: fromPlace.lat, lng: fromPlace.lng, floor: fromPlace.level, covered: false, segIndex: 0 })
    flat.push({ lat: toPlace.lat, lng: toPlace.lng, floor: toPlace.level, covered: false, segIndex: 0 })
  }

  // Non-bridge steps sit at an even fraction along the path so the map can
  // place their numbered dot.
  steps
    .filter((s) => !s.point)
    .forEach((s, i, arr) => {
      s.fraction = (i + 1) / (arr.length + 1)
    })
  return { steps, path: flat }
}

// A graph-style /route response (waypoint fallback) becomes one option.
export function graphOption(route, fromPlace, toPlace) {
  const coords = (route.nodes ?? []).map((n) => [n.lng, n.lat])
  const metres = route.totalMinutes ? route.totalMinutes * 80 : mBetween(fromPlace, toPlace)
  return {
    type: 'fastest',
    minutes: route.totalMinutes ?? Math.max(1, Math.round(metres / 80)),
    totalMetres: Math.round(metres),
    openMetres: Math.round(metres),
    indoorMetres: 0,
    floors: [fromPlace?.level, toPlace?.level].filter((v) => v != null),
    via: null,
    segments: coords.length > 1 ? [{ coords, metres: Math.round(metres), seconds: metres / 1.3, floor: toPlace?.level ?? 1, indoor: false }] : [],
  }
}

// Xin Yen's straight-line route: only used when /route itself fails.
export function straightLineOption(fromPlace, toPlace) {
  const metres = Math.max(20, mBetween(fromPlace, toPlace))
  return {
    type: 'fastest',
    minutes: Math.max(1, Math.round((metres * 1.3) / 80)),
    totalMetres: Math.round(metres),
    openMetres: Math.round(metres),
    indoorMetres: 0,
    floors: [fromPlace?.level, toPlace?.level].filter((v) => v != null),
    via: null,
    segments: [
      {
        coords: [[fromPlace.lng, fromPlace.lat], [toPlace.lng, toPlace.lat]],
        metres: Math.round(metres),
        seconds: (metres * 1.3) / 1,
        floor: fromPlace?.level ?? 1,
        indoor: false,
      },
    ],
  }
}

export const recommended = (options, weather) =>
  weather === 'Clear' || !options?.covered ? 'fastest' : 'covered'

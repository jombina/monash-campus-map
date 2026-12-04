// Pure geometry for the deck.gl route animation: the route path becomes
// coloured runs (open vs covered) sharing one timeline from 0 to LOOP_MS.
// Positions are 3D [lng, lat, z]; z lifts the trail to the floor it walks
// on so bridges cross in the air.

export const LOOP_MS = 4000
export const TRAIL_MS = 1400

// One floor is ~4 m tall; the ground floor sits at z = 0.
export const FLOOR_HEIGHT_M = 4
// Floor changes ramp over the first metres of the next segment instead of
// teleporting the walker vertically.
export const RAMP_METRES = 8
const RAMP_INSERTS = 2

const metres = (a, b) =>
  Math.hypot((b.lat - a.lat) * 111320, (b.lng - a.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180))

// "3" | "L3" | "G" | 3 -> absolute height in metres. Ground (or missing)
// is floor 1.
export function heightFor(floor) {
  const raw = String(floor ?? '').trim()
  if (!raw || /^g(round)?$/i.test(raw)) return 0
  const n = parseInt(raw.replace(/^l/i, ''), 10)
  return Number.isFinite(n) && n > 0 ? (n - 1) * FLOOR_HEIGHT_M : 0
}

const lerp = (a, b, f) => a + (b - a) * f

// Insert two intermediate points over the first RAMP_METRES of the segment
// a -> b so consecutive floors ramp up/down smoothly.
function rampPoints(a, b, segMetres) {
  const out = []
  const span = Math.min(RAMP_METRES, segMetres)
  if (span <= 0) return out
  const step = Math.min(1, RAMP_METRES / segMetres)
  const drop = b.z - a.z
  for (let k = 1; k <= RAMP_INSERTS; k++) {
    const f = (k / (RAMP_INSERTS + 1)) * step
    out.push({ lng: lerp(a.lng, b.lng, f), lat: lerp(a.lat, b.lat, f), z: a.z + drop * f, covered: b.covered })
  }
  return out
}

// Path points ({lng, lat, floor, covered}) -> timeline with 3D positions,
// keeping timestamps proportional to distance including the ramp inserts.
export function toTrips(points) {
  if (!points || points.length < 2) return { trips: [], timeline: [] }
  const lifted = points.map((p) => ({ lng: p.lng, lat: p.lat, z: heightFor(p.floor), covered: p.covered }))

  const dense = [lifted[0]]
  for (let i = 1; i < lifted.length; i++) {
    const a = dense.at(-1)
    const b = lifted[i]
    if (b.z !== a.z) dense.push(...rampPoints(a, b, metres(a, b)))
    dense.push(b)
  }

  const dist = [0]
  for (let i = 1; i < dense.length; i++) dist.push(dist[i - 1] + metres(dense[i - 1], dense[i]))
  const total = dist.at(-1) || 1
  const timeline = dense.map((p, i) => ({ position: [p.lng, p.lat, p.z], time: (dist[i] / total) * LOOP_MS, covered: p.covered }))

  const trips = []
  let run = [0]
  for (let i = 1; i < timeline.length; i++) {
    run.push(i)
    const last = i === timeline.length - 1
    if (last || timeline[i + 1].covered !== timeline[i].covered) {
      trips.push({
        covered: timeline[run[1] ?? run[0]].covered,
        path: run.map((k) => timeline[k].position),
        timestamps: run.map((k) => timeline[k].time),
      })
      run = [i]
    }
  }
  return { trips, timeline }
}

// Interpolated 3D position along the timeline at time t (ms).
export function positionAt(timeline, t) {
  for (let i = 1; i < timeline.length; i++) {
    const a = timeline[i - 1]
    const b = timeline[i]
    if (t <= b.time) {
      const f = b.time > a.time ? (t - a.time) / (b.time - a.time) : 0
      return [
        lerp(a.position[0], b.position[0], f),
        lerp(a.position[1], b.position[1], f),
        lerp(a.position[2], b.position[2], f),
      ]
    }
  }
  return timeline.at(-1)?.position ?? null
}

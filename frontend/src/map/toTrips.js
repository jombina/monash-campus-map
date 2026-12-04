// Pure geometry for the deck.gl route animation: the route path becomes
// coloured runs (open vs covered) sharing one timeline from 0 to LOOP_MS.

export const LOOP_MS = 4000
export const TRAIL_MS = 1400

const metres = (a, b) =>
  Math.hypot((b.lat - a.lat) * 111320, (b.lng - a.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180))

export function toTrips(points) {
  if (!points || points.length < 2) return { trips: [], timeline: [] }
  const dist = [0]
  for (let i = 1; i < points.length; i++) dist.push(dist[i - 1] + metres(points[i - 1], points[i]))
  const total = dist.at(-1) || 1
  const timeline = points.map((p, i) => ({ position: [p.lng, p.lat], time: (dist[i] / total) * LOOP_MS }))

  const trips = []
  let run = [0]
  for (let i = 1; i < points.length; i++) {
    run.push(i)
    const last = i === points.length - 1
    if (last || points[i + 1].covered !== points[i].covered) {
      trips.push({
        covered: points[run[1] ?? run[0]].covered,
        path: run.map((k) => timeline[k].position),
        timestamps: run.map((k) => timeline[k].time),
      })
      run = [i]
    }
  }
  return { trips, timeline }
}

// Interpolated position along the timeline at time t (ms).
export function positionAt(timeline, t) {
  for (let i = 1; i < timeline.length; i++) {
    const a = timeline[i - 1]
    const b = timeline[i]
    if (t <= b.time) {
      const f = b.time > a.time ? (t - a.time) / (b.time - a.time) : 0
      return [a.position[0] + (b.position[0] - a.position[0]) * f, a.position[1] + (b.position[1] - a.position[1]) * f]
    }
  }
  return timeline.at(-1)?.position ?? null
}

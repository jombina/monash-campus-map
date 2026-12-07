// Pure: which known bridge a walked stretch crosses, read from the path
// shape. Live MazeMap routes carry no bridge tag: their deck is plain indoor
// floor, so without this the crossing hides inside a long corridor walk.
import { KNOWN_BRIDGES } from '../data/bridges.js'

const NEAR_M = 3
const M_PER_DEG = 111320

function offLine(p, [[ax, ay], [bx, by]]) {
  const k = Math.cos((ay * Math.PI) / 180)
  const [vx, vy] = [(bx - ax) * k, by - ay]
  const [wx, wy] = [(p.lng - ax) * k, p.lat - ay]
  const t = Math.max(0, Math.min(1, (vx * wx + vy * wy) / (vx * vx + vy * vy)))
  return Math.hypot(wx - t * vx, wy - t * vy) * M_PER_DEG
}

// The stretch ending at path[i] is on a bridge when its middle lies on the
// bridge's line, on the bridge's own floor; read at the middle so both
// walking directions tag the same stretch.
export function bridgeAt(a, b) {
  if (a.floor !== b.floor) return null
  const mid = { lng: (a.lng + b.lng) / 2, lat: (a.lat + b.lat) / 2 }
  return KNOWN_BRIDGES.find((br) => br.line && br.level === b.floor && offLine(mid, br.line) <= NEAR_M) ?? null
}

// The path with every bridge stretch marked as a crossing (roofed, not
// indoor), so steps name it. Only for routes that do not already name one.
export function tagBridges(path) {
  return path.map((p, i) => (i && bridgeAt(path[i - 1], p) ? { ...p, covered: true, indoor: false } : p))
}

export function bridgeOn(points) {
  for (let i = 1; i < points.length; i++) {
    const br = bridgeAt(points[i - 1], points[i])
    if (br) return br
  }
  return null
}

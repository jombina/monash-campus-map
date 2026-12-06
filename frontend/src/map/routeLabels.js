// Pure: which places to label along the active route. Rooms within
// RADIUS_M of the route line, on the floor the route is on there, plus the
// start and end. Output is a GeoJSON FeatureCollection of points with a
// `rank` (lower places first): end 0, start 1, rooms 2, shops 3.

import { placeName, placeSub } from '../ui/format/placeName.js'

export const RADIUS_M = 20
export const MAX_LABELS = 12

const SHOP = /caf[eé]|shop|store|mart|kiosk|food|restaurant|maybank|bank|atm|print|canteen|book/i
// Service spaces nobody looks for: risers/voids ("73-VD01"), M-prefixed
// toilets/plant rooms ("M7301").
const SERVICE = /^\d+-[A-Z]{2}\d+|^M\d{3,}/

const M_PER_DEG = 111320

const floorOf = (f) => {
  const n = parseInt(String(f ?? '1').replace(/^l/i, ''), 10)
  return Number.isFinite(n) ? n : 1
}

// "6108-Kiosk 8 - Rice On" from a multi-line MazeMap code; names win.
export function roomText({ code, name }) {
  if (name && String(name).trim()) return String(name).trim()
  const lines = String(code ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
  const line = lines.find((l) => /[a-z]{3}/i.test(l)) ?? lines[0] ?? ''
  return line.replace(/^\d+[A-Z]?-(?=[A-Za-z])/, '')
}

function centroid(geometry) {
  const ring = geometry.type === 'Polygon' ? geometry.coordinates[0] : geometry.type === 'MultiPolygon' ? geometry.coordinates[0][0] : [geometry.coordinates]
  let x = 0
  let y = 0
  for (const [lng, lat] of ring) {
    x += lng
    y += lat
  }
  return [x / ring.length, y / ring.length]
}

// Metres from point p to segment a-b (all [lng, lat]), flat-earth at campus scale.
export function distToSegmentM(p, a, b) {
  const k = Math.cos((p[1] * Math.PI) / 180) * M_PER_DEG
  const ax = (a[0] - p[0]) * k
  const ay = (a[1] - p[1]) * M_PER_DEG
  const bx = (b[0] - p[0]) * k
  const by = (b[1] - p[1]) * M_PER_DEG
  const dx = bx - ax
  const dy = by - ay
  const len2 = dx * dx + dy * dy
  const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0
  return Math.hypot(ax + t * dx, ay + t * dy)
}

// A class destination is named after its unit; its sub already reads
// "B7 · L3 · Library", which is the place to show. Unit-coded venue names
// ("MA_Tutorial_6423") are cleaned by the shared formatter.
const pinText = (p) => {
  const sub = placeSub(p.sub)
  if (/^[^·]+ · L\d+ · .+$/.test(sub ?? '')) return sub
  return [p.building, p.level != null ? `L${p.level}` : null, placeName(p.name) ?? p.name].filter(Boolean).join(' · ')
}

const point = (coords, props) => ({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: coords } })

export function routeLabels(path, rooms, { from, to, radiusM = RADIUS_M, max = MAX_LABELS } = {}) {
  const empty = { type: 'FeatureCollection', features: [] }
  if (!path || path.length < 2) return empty

  const segs = []
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]
    const b = path[i]
    if (floorOf(a.floor) === floorOf(b.floor)) segs.push({ a: [a.lng, a.lat], b: [b.lng, b.lat], floor: floorOf(a.floor) })
  }
  const pad = radiusM / M_PER_DEG
  const lngs = path.map((p) => p.lng)
  const lats = path.map((p) => p.lat)
  const box = { w: Math.min(...lngs) - pad * 1.1, e: Math.max(...lngs) + pad * 1.1, s: Math.min(...lats) - pad, n: Math.max(...lats) + pad }

  const ends = [to && { place: to, rank: 0, kind: 'end' }, from && { place: from, rank: 1, kind: 'start' }].filter(Boolean)
  const endNames = new Set(ends.map((e) => e.place.name?.toLowerCase()))
  const best = new Map()
  for (const f of rooms?.features ?? []) {
    const r = f.properties
    if (r.kind !== 'room' || SERVICE.test(r.code ?? '')) continue
    const c = centroid(f.geometry)
    if (c[0] < box.w || c[0] > box.e || c[1] < box.s || c[1] > box.n) continue
    const text = roomText(r)
    if (!text || endNames.has(text.toLowerCase())) continue
    let d = Infinity
    for (const s of segs) if (s.floor === r.floor) d = Math.min(d, distToSegmentM(c, s.a, s.b))
    if (d > radiusM) continue
    const shop = SHOP.test(`${r.code} ${r.name ?? ''}`)
    const prev = best.get(text)
    if (!prev || d < prev.d) best.set(text, { c, d, text, shop })
  }

  const rooms_ = [...best.values()].sort((x, y) => Number(x.shop) - Number(y.shop) || x.d - y.d).slice(0, Math.max(0, max - ends.length))
  return {
    type: 'FeatureCollection',
    features: [
      ...ends.map((e) => point([e.place.lng, e.place.lat], { label: pinText(e.place), kind: e.kind, rank: e.rank })),
      ...rooms_.map((r) => point(r.c, { label: r.text, kind: r.shop ? 'shop' : 'room', rank: (r.shop ? 3 : 2) + Math.min(r.d, radiusM) / 100 })),
    ],
  }
}

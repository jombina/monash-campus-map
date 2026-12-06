// Route geometry builders. The whole route is always drawn: covered/indoor
// segments as periwinkle, open segments as coral. While a walk is on, each
// point carries the walk state of its step (done greyed, current glowing)
// via stepLines(); without steps, routeLines() draws the plain route.

export function routeLines(points, progress = 1) {
  const coords = points.map((p) => [p.lng, p.lat])
  const sliced = sliceAlong(coords, progress)
  const visible = points.slice(0, Math.max(1, sliced.length))
  if (visible.length < 2) return { type: 'FeatureCollection', features: [] }
  const features = []
  let run = []
  let runCovered = visible[0].covered
  const flush = () => {
    if (run.length > 1) {
      features.push({
        type: 'Feature',
        properties: { covered: runCovered ? 1 : 0, state: null },
        geometry: { type: 'LineString', coordinates: run },
      })
    }
    run = []
  }
  for (let i = 0; i < visible.length; i++) {
    const c = [visible[i].lng, visible[i].lat]
    if (i === 0) {
      run.push(c)
      continue
    }
    if (visible[i].covered !== runCovered) {
      run.push(c)
      flush()
      runCovered = visible[i].covered
    }
    run.push(c)
  }
  flush()
  return { type: 'FeatureCollection', features }
}

// Route lines by walking state: each step's own geometry becomes one
// feature (covered/indoor vs open, plus "done"/"current"/"next") so the
// static layers can grey out the done legs and the layer filters keep
// working. Steps without geometry (lift, arrival) contribute nothing.
export function stepLines(steps) {
  const features = []
  for (const s of steps ?? []) {
    if (!s.points || s.points.length < 2) continue
    features.push({
      type: 'Feature',
      properties: { covered: s.covered ? 1 : 0, state: s.state ?? null },
      geometry: { type: 'LineString', coordinates: s.points.map((p) => [p.lng, p.lat]) },
    })
  }
  return { type: 'FeatureCollection', features }
}

export function stepDots(steps, path) {
  if (!steps?.length || !path?.length) return { type: 'FeatureCollection', features: [] }
  const total = path.length - 1
  const features = steps.map((s, i) => {
    const idx =
      s.point != null
        ? nearestIndex(path, s.point)
        : s.fraction != null
          ? Math.round(s.fraction * total)
          : i === 0
            ? 0
            : i === steps.length - 1
              ? total
              : Math.round((i / (steps.length - 1)) * total)
    const p = path[Math.min(total, Math.max(0, idx))]
    return {
      type: 'Feature',
      properties: { step: i + 1, bridge: s.point != null, chip: s.chip },
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
    }
  })
  return { type: 'FeatureCollection', features }
}

function nearestIndex(path, point) {
  let best = 0
  let bestD = Infinity
  for (let i = 0; i < path.length; i++) {
    const d = (path[i].lat - point.lat) ** 2 + (path[i].lng - point.lng) ** 2
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  return best
}

function sliceAlong(coords, t) {
  if (t >= 1 || coords.length < 2) return coords
  const segs = coords.slice(1).map((c, i) => Math.hypot(c[0] - coords[i][0], c[1] - coords[i][1]))
  let remaining = segs.reduce((a, b) => a + b, 0) * t
  const out = [coords[0]]
  for (let i = 0; i < segs.length; i++) {
    if (remaining >= segs[i]) {
      out.push(coords[i + 1])
      remaining -= segs[i]
      continue
    }
    const f = segs[i] ? remaining / segs[i] : 0
    out.push([
      coords[i][0] + (coords[i + 1][0] - coords[i][0]) * f,
      coords[i][1] + (coords[i + 1][1] - coords[i][1]) * f,
    ])
    break
  }
  return out
}

// One label point per campus building (features with an id), at the centre
// of its outer ring. B-codes read better than long names on a phone.
export function buildingLabels(buildings) {
  const features = []
  for (const f of buildings.features) {
    const { id, name, height } = f.properties
    if (!id) continue
    const ring = f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0]
    const [lng, lat] = ring.reduce(([x, y], [a, b]) => [x + a / ring.length, y + b / ring.length], [0, 0])
    const label = /^B\d/.test(id) ? id : name
    features.push({ type: 'Feature', properties: { id, label, height }, geometry: { type: 'Point', coordinates: [lng, lat] } })
  }
  return { type: 'FeatureCollection', features }
}

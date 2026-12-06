const toLngLat = ([lat, lng]) => [lng, lat]

export function routeLines(routes, progress = 1) {
  const all = routes.flatMap((r, i) => (i === 0 ? r.path : r.path.slice(1))).map(toLngLat)
  const coords = sliceAlong(all, progress)
  const features = coords.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } }] : []
  return { type: 'FeatureCollection', features }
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
    out.push([coords[i][0] + (coords[i + 1][0] - coords[i][0]) * f, coords[i][1] + (coords[i + 1][1] - coords[i][1]) * f])
    break
  }
  return out
}

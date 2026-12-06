// Pure helpers for step-by-step navigation on the map: which state each
// step's line is drawn in, which points the camera fits, and overlay padding
// that always leaves a visible area (a sheet taller than the map once gave
// MapLibre a NaN camera on small phones).

export function stepState(i, stepIndex, arrived) {
  if (arrived || i < stepIndex) return 'done'
  if (i === stepIndex) return 'current'
  return 'next'
}

export function withStepStates(steps, stepIndex, arrived) {
  return (steps ?? []).map((s, i) => ({ ...s, state: stepState(i, stepIndex, arrived) }))
}

// The current step's own geometry plus the next step's start, so the turn
// ahead stays in view. Steps without geometry (lift) fall back to their dot.
export function currentLegPoints(steps, stepIndex, arrived) {
  if (arrived || !steps?.length) return null
  const i = Math.min(stepIndex, steps.length - 1)
  const cur = steps[i]
  const next = steps[i + 1]
  const own = cur?.points?.length > 1 ? cur.points : cur?.point ? [cur.point] : []
  if (!own.length) return null
  if (next?.point) return [...own, next.point]
  if (next?.points?.length) return [...own, ...next.points.slice(0, 2)]
  return own
}

// Scales top/bottom insets down so at least `minVisible` px of map stays
// open between them.
export function fitPadding(insets, mapHeight, side, minVisible = 120) {
  const top = Math.max(0, insets?.top ?? 0)
  const bottom = Math.max(0, insets?.bottom ?? 0)
  const room = Math.max(0, (mapHeight || 0) - minVisible)
  const scale = top + bottom > room ? room / (top + bottom || 1) : 1
  return { top: Math.floor(top * scale), bottom: Math.floor(bottom * scale), left: side, right: side }
}

// The point at fraction t (0..1) of a polyline's length, for the dot that
// travels along the current step.
export function pointAlong(points, t) {
  if (!points?.length) return null
  if (points.length === 1) return { lng: points[0].lng, lat: points[0].lat }
  const segs = points.slice(1).map((p, i) => Math.hypot(p.lng - points[i].lng, p.lat - points[i].lat))
  const total = segs.reduce((a, b) => a + b, 0)
  let left = Math.min(1, Math.max(0, t || 0)) * total
  for (let i = 0; i < segs.length; i++) {
    if (left <= segs[i] && segs[i] > 0) {
      const f = left / segs[i]
      return { lng: points[i].lng + (points[i + 1].lng - points[i].lng) * f, lat: points[i].lat + (points[i + 1].lat - points[i].lat) * f }
    }
    left -= segs[i]
  }
  const last = points.at(-1)
  return { lng: last.lng, lat: last.lat }
}

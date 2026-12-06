import { pointAlong } from './stepFocus.js'
import { prefersReducedMotion } from '../ui/motion/reducedMotion.js'

const LOOP_MS = 1800
const EMPTY = { type: 'FeatureCollection', features: [] }
const dot = (p) => ({ type: 'FeatureCollection', features: p ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } }] : [] })

// Loops a dot from the current step's start to its end on the 'step-mover'
// source. Returns stop(), which also clears the dot.
export function startStepMover(map, points) {
  const source = map.getSource('step-mover')
  if (!source || !points?.length) return () => {}
  if (prefersReducedMotion() || points.length < 2) {
    source.setData(dot(points[0]))
    return () => source.setData(EMPTY)
  }
  let frame = 0
  const start = performance.now()
  const tick = (now) => {
    source.setData(dot(pointAlong(points, ((now - start) % LOOP_MS) / LOOP_MS)))
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => {
    cancelAnimationFrame(frame)
    source.setData(EMPTY)
  }
}

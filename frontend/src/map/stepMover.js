import { pointAlong } from './stepFocus.js'
import { metresBetween } from '../state/pathLegs.js'
import { prefersReducedMotion } from '../ui/motion/reducedMotion.js'

const LOOP_MS = 1800
const PULSE_M = 3
const HALO_R = 11
const EMPTY = { type: 'FeatureCollection', features: [] }
const dot = (p) => ({ type: 'FeatureCollection', features: p ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } }] : [] })

// Loops a dot from the current step's start to its end on the 'step-mover'
// source. Returns stop(), which also clears the dot.
export function startStepMover(map, points) {
  const source = map.getSource('step-mover')
  if (!source || !points?.length) return () => {}
  const span = points.length > 1 ? metresBetween(points[0], points.at(-1)) : 0
  if (prefersReducedMotion()) {
    source.setData(dot(points.at(-1)))
    return () => source.setData(EMPTY)
  }
  // A lift ride or the arrival barely moves on the map: the dot stays at the
  // step's end and its halo pulses instead.
  if (span < PULSE_M) {
    source.setData(dot(points.at(-1)))
    let frame = 0
    const start = performance.now()
    const tick = (now) => {
      const t = ((now - start) % LOOP_MS) / LOOP_MS
      map.setPaintProperty('step-mover-halo', 'circle-radius', HALO_R + 10 * Math.sin(Math.PI * t))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      map.setPaintProperty('step-mover-halo', 'circle-radius', HALO_R)
      source.setData(EMPTY)
    }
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

// The dot resting at one point (the destination once the walk is done).
export function settleStepMover(map, point) {
  const source = map.getSource('step-mover')
  if (!source || !point) return () => {}
  source.setData(dot(point))
  return () => source.setData(EMPTY)
}

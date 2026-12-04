import { MapboxOverlay } from '@deck.gl/mapbox'
import { createTripsLayer } from './tripsLayer.js'
import { createTripHeadLayers } from './tripHeadLayer.js'
import { LOOP_MS, positionAt, toTrips } from './toTrips.js'
import { prefersReducedMotion } from '../ui/motion/reducedMotion.js'

// deck.gl overlay on the MapLibre map that loops a walker along the chosen
// route. Returns { show(path), clear(), destroy() }.
export function createRouteDeck(map) {
  const overlay = new MapboxOverlay({ interleaved: false, layers: [] })
  map.addControl(overlay)
  let frame = 0

  const stop = () => {
    cancelAnimationFrame(frame)
    frame = 0
  }

  const clear = () => {
    stop()
    overlay.setProps({ layers: [] })
  }

  const show = (path) => {
    stop()
    const { trips, timeline } = toTrips(path)
    if (!trips.length) return clear()
    // Reduced motion: the whole trail drawn once, no walking head.
    if (prefersReducedMotion()) {
      overlay.setProps({ layers: [createTripsLayer(trips, LOOP_MS, LOOP_MS)] })
      return
    }
    const start = performance.now()
    const tick = (now) => {
      const t = (now - start) % LOOP_MS
      overlay.setProps({ layers: [createTripsLayer(trips, t), ...createTripHeadLayers(positionAt(timeline, t))] })
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }

  const destroy = () => {
    stop()
    map.removeControl(overlay)
  }

  return { show, clear, destroy }
}

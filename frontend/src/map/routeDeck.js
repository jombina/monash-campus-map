import { MapboxOverlay } from '@deck.gl/mapbox'
import { createTripsLayer } from './tripsLayer.js'
import { createTripHeadLayers } from './tripHeadLayer.js'
import { createRouteWallLayer } from './routeWallLayer.js'
import { LOOP_MS, positionAt, toTrips } from './toTrips.js'
import { prefersReducedMotion } from '../ui/motion/reducedMotion.js'

// Camera posture for a route that leaves the ground: pitch 60, bridge side-on.
const TILT_PITCH = 60
const TILT_BEARING = -115
const TILT_MS = 1200

// deck.gl overlay on the MapLibre map that loops a walker along the chosen
// route. Returns { show(path), clear(), destroy() }.
export function createRouteDeck(map) {
  const overlay = new MapboxOverlay({ interleaved: false, layers: [] })
  map.addControl(overlay)
  let frame = 0
  let tiltedFor = null

  const stop = () => {
    cancelAnimationFrame(frame)
    frame = 0
  }

  const clear = () => {
    stop()
    tiltedFor = null
    overlay.setProps({ layers: [] })
  }

  // Ease the camera so a route that climbs reads as 3D; once per new path.
  const tiltOnce = (path) => {
    const key = path
    if (tiltedFor === key) return
    tiltedFor = key
    if (prefersReducedMotion()) return
    map.easeTo({ pitch: TILT_PITCH, bearing: TILT_BEARING, duration: TILT_MS })
  }

  const show = (path) => {
    stop()
    tiltedFor = null
    const { trips, timeline } = toTrips(path)
    if (!trips.length) return clear()
    const walls = timeline.some((p) => p.position[2] > 0)
    const wallLayer = walls ? createRouteWallLayer(timeline) : null
    if (walls) tiltOnce(path)
    // Reduced motion: the whole trail drawn once, no walking head.
    if (prefersReducedMotion()) {
      overlay.setProps({ layers: [wallLayer, createTripsLayer(trips, LOOP_MS, LOOP_MS)].filter(Boolean) })
      return
    }
    const start = performance.now()
    const tick = (now) => {
      const t = (now - start) % LOOP_MS
      overlay.setProps({
        layers: [
          wallLayer,
          createTripsLayer(trips, t),
          ...createTripHeadLayers(positionAt(timeline, t)),
        ].filter(Boolean),
      })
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

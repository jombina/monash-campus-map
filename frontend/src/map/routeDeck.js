import { MapboxOverlay } from '@deck.gl/mapbox'
import { createTripsLayer } from './tripsLayer.js'
import { createTripHeadLayers } from './tripHeadLayer.js'
import { createRoofLayer, createRouteWallLayer } from './routeWallLayer.js'
import { createExposureLayer } from './exposureLayer.js'
import { routePalette } from './weatherPalette.js'
import { LOOP_MS, positionAt, toTrips } from './toTrips.js'
import { prefersReducedMotion } from '../ui/motion/reducedMotion.js'

// deck.gl overlay on the MapLibre map that loops a walker along the chosen
// route, with the covered parts raised under a roof and the open parts
// glowing in the weather's colour. Returns { show(path), setWeather(w),
// clear(), destroy() }.
export function createRouteDeck(map) {
  const overlay = new MapboxOverlay({ interleaved: false, layers: [] })
  map.addControl(overlay)
  let frame = 0
  let palette = routePalette('Clear')
  let lastPath = null

  const stop = () => {
    cancelAnimationFrame(frame)
    frame = 0
  }

  const clear = () => {
    stop()
    lastPath = null
    overlay.setProps({ layers: [] })
  }

  const show = (path) => {
    stop()
    lastPath = path
    const { trips, timeline } = toTrips(path)
    if (!trips.length) return clear()
    const shelter = () => [
      createRoofLayer(trips, palette.covered.rgb),
      timeline.some((p) => p.position[2] > 0) ? createRouteWallLayer(timeline, palette.covered.rgb) : null,
    ]
    // Reduced motion: the whole trail drawn once, still glow, no walker.
    if (prefersReducedMotion()) {
      overlay.setProps({ layers: [...shelter(), createExposureLayer(trips, { ...palette.open, effect: 'still' }, 0), createTripsLayer(trips, LOOP_MS, LOOP_MS, palette)].filter(Boolean) })
      return
    }
    const start = performance.now()
    const tick = (now) => {
      const t = (now - start) % LOOP_MS
      overlay.setProps({
        layers: [
          ...shelter(),
          createExposureLayer(trips, palette.open, now - start),
          createTripsLayer(trips, t, undefined, palette),
          ...createTripHeadLayers(positionAt(timeline, t)),
        ].filter(Boolean),
      })
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }

  const setWeather = (weather) => {
    palette = routePalette(weather)
    if (lastPath && prefersReducedMotion()) show(lastPath)
  }

  const destroy = () => {
    stop()
    map.removeControl(overlay)
  }

  return { show, setWeather, clear, destroy }
}

import { PathLayer } from '@deck.gl/layers'
import { exposureGlow } from './weatherPalette.js'

// Glow under the open-air parts of the route, coloured and animated by the
// weather (pulse in heat, ripple in rain, still in haze/clear).
export function createExposureLayer(trips, open, t) {
  const { alpha, widthPx } = exposureGlow(open.effect, t)
  return new PathLayer({
    id: 'route-exposure',
    data: trips.filter((d) => !d.covered),
    getPath: (d) => d.path,
    getColor: [...open.rgb, Math.round(alpha * 255)],
    widthUnits: 'pixels',
    getWidth: widthPx,
    capRounded: true,
    jointRounded: true,
    updateTriggers: { getColor: [open.hex, alpha], getWidth: widthPx },
  })
}

import { TripsLayer } from '@deck.gl/geo-layers'
import { TRAIL_MS } from './toTrips.js'

const TRAIL_WIDTH_PX = 6

// Walking trail over the static route, coloured by exposure: covered stays
// green, open-air takes the weather's colour. Positions stay 3D so the
// trail rides the bridge deck.
export function createTripsLayer(trips, currentTime, trailLength = TRAIL_MS, palette) {
  return new TripsLayer({
    id: 'route-trips',
    data: trips,
    getPath: (d) => d.path,
    getTimestamps: (d) => d.timestamps,
    getColor: (d) => (d.covered ? palette.covered.rgb : palette.open.rgb),
    updateTriggers: { getColor: [palette.covered.hex, palette.open.hex] },
    widthMinPixels: TRAIL_WIDTH_PX,
    capRounded: true,
    jointRounded: true,
    fadeTrail: true,
    trailLength,
    currentTime,
  })
}

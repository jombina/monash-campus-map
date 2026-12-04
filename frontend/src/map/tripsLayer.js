import { TripsLayer } from '@deck.gl/geo-layers'
import { TRAIL_MS } from './toTrips.js'

const COVERED = [108, 140, 255]
const OPEN = [255, 138, 122]
const TRAIL_WIDTH_PX = 6

// Walking trail over the static route: coral where open-air, periwinkle where
// covered. Positions stay 3D so the trail rides the bridge deck.
export function createTripsLayer(trips, currentTime, trailLength = TRAIL_MS) {
  return new TripsLayer({
    id: 'route-trips',
    data: trips,
    getPath: (d) => d.path,
    getTimestamps: (d) => d.timestamps,
    getColor: (d) => (d.covered ? COVERED : OPEN),
    widthMinPixels: TRAIL_WIDTH_PX,
    capRounded: true,
    jointRounded: true,
    fadeTrail: true,
    trailLength,
    currentTime,
  })
}

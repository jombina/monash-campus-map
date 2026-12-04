import { TripsLayer } from '@deck.gl/geo-layers'
import { TRAIL_MS } from './toTrips.js'

const COVERED = [108, 140, 255]
const OPEN = [255, 138, 122]

// Walking trail over the static route: coral where open-air, periwinkle where covered.
export function createTripsLayer(trips, currentTime, trailLength = TRAIL_MS) {
  return new TripsLayer({
    id: 'route-trips',
    data: trips,
    getPath: (d) => d.path,
    getTimestamps: (d) => d.timestamps,
    getColor: (d) => (d.covered ? COVERED : OPEN),
    widthMinPixels: 7,
    capRounded: true,
    jointRounded: true,
    fadeTrail: true,
    trailLength,
    currentTime,
  })
}

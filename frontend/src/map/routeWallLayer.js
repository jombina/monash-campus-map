import { PathLayer } from '@deck.gl/layers'

// Covered parts of the route drawn as a raised shelter: thin walls from
// each lifted point down to the ground, and a soft roof line above every
// covered run, so the eye reads why the bridge is 0 m in the open.
const WALL_WIDTH_PX = 2
const ROOF_WIDTH_PX = 12
const ROOF_ABOVE_M = 3
const GROUND_Z = 0
const WALL_ALPHA = 0.35 * 255
const ROOF_ALPHA = 0.28 * 255

// Covered timeline points above ground -> ground-to-height wall paths.
export function toWalls(timeline) {
  return timeline
    .filter((p) => p.covered && p.position[2] > 0)
    .map((p) => [
      [p.position[0], p.position[1], GROUND_Z],
      p.position,
    ])
}

// Covered trips lifted by ROOF_ABOVE_M -> roof outline paths.
export function toRoofs(trips) {
  return trips.filter((d) => d.covered).map((d) => d.path.map(([x, y, z]) => [x, y, z + ROOF_ABOVE_M]))
}

export function createRouteWallLayer(timeline, colour) {
  return new PathLayer({
    id: 'route-walls',
    data: toWalls(timeline),
    getPath: (d) => d,
    getColor: [...colour, WALL_ALPHA],
    updateTriggers: { getColor: colour.join() },
    widthUnits: 'pixels',
    getWidth: WALL_WIDTH_PX,
  })
}

export function createRoofLayer(trips, colour) {
  return new PathLayer({
    id: 'route-roof',
    data: toRoofs(trips),
    getPath: (d) => d,
    getColor: [...colour, ROOF_ALPHA],
    updateTriggers: { getColor: colour.join() },
    widthUnits: 'pixels',
    getWidth: ROOF_WIDTH_PX,
    capRounded: true,
    jointRounded: true,
  })
}

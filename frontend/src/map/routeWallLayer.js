import { PathLayer } from '@deck.gl/layers'

// Thin vertical "shadow" lines dropped from each covered point that sits
// above the ground down to z = 0, so the eye reads the lifted bridge trail.
const WALL_WIDTH_PX = 2
const GROUND_Z = 0
const COVERED_PERIWINKLE = [108, 140, 255]
const WALL_ALPHA = 0.35 * 255

// Covered timeline points above ground -> ground-to-height wall paths.
export function toWalls(timeline) {
  return timeline
    .filter((p) => p.covered && p.position[2] > 0)
    .map((p) => [
      [p.position[0], p.position[1], GROUND_Z],
      p.position,
    ])
}

export function createRouteWallLayer(timeline) {
  return new PathLayer({
    id: 'route-walls',
    data: toWalls(timeline),
    getPath: (d) => d,
    getColor: [...COVERED_PERIWINKLE, WALL_ALPHA],
    widthUnits: 'pixels',
    getWidth: WALL_WIDTH_PX,
  })
}

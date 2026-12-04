import { ScatterplotLayer } from '@deck.gl/layers'

const GLOW_RADIUS_PX = 14
const CORE_RADIUS_PX = 9
const CORE_STROKE_PX = 3

// Glowing head of the walking trail: soft halo plus a white core. Positions
// stay 3D and depthTest is off so the dot is never swallowed by a building
// while it crosses the bridge.
export function createTripHeadLayers(position) {
  const data = position ? [{ position }] : []
  return [
    new ScatterplotLayer({
      id: 'route-head-glow',
      data,
      getPosition: (d) => d.position,
      getFillColor: [108, 140, 255, 90],
      radiusUnits: 'pixels',
      getRadius: GLOW_RADIUS_PX,
      parameters: { depthTest: false },
    }),
    new ScatterplotLayer({
      id: 'route-head-core',
      data,
      getPosition: (d) => d.position,
      getFillColor: [255, 255, 255, 255],
      getLineColor: [61, 92, 224, 255],
      stroked: true,
      lineWidthUnits: 'pixels',
      getLineWidth: CORE_STROKE_PX,
      radiusUnits: 'pixels',
      getRadius: CORE_RADIUS_PX,
      billboard: true,
      parameters: { depthTest: false },
    }),
  ]
}

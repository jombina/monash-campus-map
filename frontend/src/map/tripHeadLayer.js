import { ScatterplotLayer } from '@deck.gl/layers'

// Glowing head of the walking trail: soft halo plus a white core.
export function createTripHeadLayers(position) {
  const data = position ? [{ position }] : []
  return [
    new ScatterplotLayer({
      id: 'route-head-glow',
      data,
      getPosition: (d) => d.position,
      getFillColor: [108, 140, 255, 90],
      radiusUnits: 'pixels',
      getRadius: 14,
    }),
    new ScatterplotLayer({
      id: 'route-head-core',
      data,
      getPosition: (d) => d.position,
      getFillColor: [255, 255, 255, 255],
      getLineColor: [61, 92, 224, 255],
      stroked: true,
      lineWidthUnits: 'pixels',
      getLineWidth: 3,
      radiusUnits: 'pixels',
      getRadius: 6,
    }),
  ]
}

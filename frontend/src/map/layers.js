// MapLibre layer definitions. Route style per Stitch: covered/indoor solid
// periwinkle (with glow), open dashed coral; done steps grey.

const OTHER_BUILDING = '#EEEBF8'
const CAMPUS_BUILDING = '#E3DCFF'
const TARGET = '#6C8CFF'
const GREY = '#9CA3AF'
const CORAL = '#FF8A7A'
const EVENT = '#594F7A'
const NONE = '__none__'

const isTarget = (id) => ['==', ['get', 'id'], id ?? NONE]
const notTarget = (id) => ['!=', ['get', 'id'], id ?? NONE]
export const glowFilter = isTarget
export const solidFilter = notTarget
export const ghostFilter = isTarget

export const buildingLayers = [
  {
    id: 'campus-glow',
    type: 'line',
    source: 'campus',
    filter: isTarget(null),
    paint: { 'line-color': TARGET, 'line-width': 22, 'line-blur': 16, 'line-opacity': 0.6 },
  },
  {
    id: 'campus-3d',
    type: 'fill-extrusion',
    source: 'campus',
    filter: notTarget(null),
    paint: {
      'fill-extrusion-color': ['case', ['to-boolean', ['get', 'id']], CAMPUS_BUILDING, OTHER_BUILDING],
      'fill-extrusion-height': ['get', 'height'],
      'fill-extrusion-opacity': 0.92,
      'fill-extrusion-vertical-gradient': true,
    },
  },
]

// Campus building names: always drawn (no collision culling) so every
// building keeps its label at campus zoom.
export const buildingLabelLayer = {
  id: 'campus-labels',
  type: 'symbol',
  source: 'campus-labels',
  minzoom: 15.5,
  layout: {
    'text-field': ['get', 'label'],
    'text-font': ['Noto Sans Bold'],
    'text-size': ['interpolate', ['linear'], ['zoom'], 15.5, 11, 18, 15],
    'text-allow-overlap': true,
    'text-ignore-placement': true,
    'text-letter-spacing': 0.04,
    'symbol-z-order': 'source',
  },
  paint: { 'text-color': '#3D5CE0', 'text-halo-color': '#FFFFFF', 'text-halo-width': 2, 'text-halo-blur': 0.5 },
}

// The target building is drawn see-through so the floor plan stays readable.
export const ghostLayer = {
  id: 'campus-target',
  type: 'fill-extrusion',
  source: 'campus',
  filter: isTarget(null),
  paint: { 'fill-extrusion-color': TARGET, 'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-opacity': 0.28 },
}

export const floorFilter = (building, floor) => ['all', ['==', ['get', 'building'], building ?? NONE], ['==', ['get', 'floor'], floor ?? -99]]
export const roomColor = (code) => ['case', ['==', ['get', 'code'], code ?? NONE], TARGET, ['match', ['get', 'kind'], 'elevator', '#22d3ee', 'stairs', '#475569', '#f5f2ff']]

export const roomLayers = [
  {
    id: 'rooms-fill',
    type: 'fill',
    source: 'rooms',
    filter: floorFilter(null, null),
    paint: {
      'fill-color': ['case', ['==', ['get', 'code'], ['literal', NONE]], TARGET, ['match', ['get', 'kind'], 'elevator', '#22d3ee', 'stairs', '#475569', '#f5f2ff']],
      // Fade the plan in over a modest zoom band so the level layout is
      // readable well before the camera is right on top of the building.
      'fill-opacity': ['interpolate', ['linear'], ['zoom'], 15.8, 0, 16.6, 0.92],
    },
  },
  { id: 'rooms-line', type: 'line', source: 'rooms', filter: floorFilter(null, null), paint: { 'line-color': '#334155', 'line-width': 1.2, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 15.8, 0, 16.6, 1] } },
  {
    id: 'rooms-label',
    type: 'symbol',
    source: 'rooms',
    minzoom: 15.8,
    filter: floorFilter(null, null),
    layout: { 'text-field': ['get', 'code'], 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 15.8, 8, 18, 11], 'text-padding': 1, 'symbol-placement': 'point' },
    paint: { 'text-color': '#0f172a', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.4, 'text-opacity': ['interpolate', ['linear'], ['zoom'], 16, 0, 16.8, 1] },
  },
]

// Second copy of the room layers for the ORIGIN floor: with a route, both
// ends of the walk show their internal layout, not just the destination.
// These sit under the destination copy; the origin filter swaps in
// CampusMap.jsx.
export const originRoomLayers = roomLayers.map((l) => ({
  ...l,
  id: `${l.id}-origin`,
  // Label copies never collide with the destination floor's labels.
  layout: l.type === 'symbol' ? { ...l.layout, 'text-size': ['interpolate', ['linear'], ['zoom'], 15.8, 8, 18, 10] } : (l.layout ?? {}),
  paint: l.type === 'symbol'
    ? { ...l.paint, 'text-color': '#334155' }
    : l.type === 'fill'
      ? { ...l.paint, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 15.8, 0, 16.6, 0.75] }
      : { ...l.paint, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 15.8, 0, 16.6, 0.8] },
}))

const lineLayout = { 'line-cap': 'round', 'line-join': 'round' }

// The option not picked, drawn faintly under the chosen route.
export const altRouteLayer = {
  id: 'route-alt',
  type: 'line',
  source: 'route-alt',
  layout: { 'line-cap': 'round', 'line-join': 'round' },
  paint: { 'line-color': '#8DA2F5', 'line-width': 4, 'line-opacity': 0.4 },
}

// Route: covered (periwinkle, glowing) vs open (dashed coral). The whole
// route is always drawn. While a walk is on, each feature carries its step's
// `state` (done/current/next): done legs thin grey, later legs faded, and
// the current leg solid and bold on top (route-current and route-done sit above the plain lines).
export const routeLayers = [
  { id: 'route-glow', type: 'line', source: 'route', filter: ['==', ['get', 'covered'], 1], layout: lineLayout, paint: { 'line-color': TARGET, 'line-width': 16, 'line-blur': 9, 'line-opacity': ['match', ['get', 'state'], 'current', 0.45, 'next', 0.12, 'done', 0, 0.45] } },
  { id: 'route-covered', type: 'line', source: 'route', filter: ['==', ['get', 'covered'], 1], layout: lineLayout, paint: { 'line-color': '#5575EB', 'line-width': 5.5, 'line-opacity': ['match', ['get', 'state'], 'next', 0.4, 'done', 0, 1] } },
  { id: 'route-open', type: 'line', source: 'route', filter: ['==', ['get', 'covered'], 0], layout: { ...lineLayout }, paint: { 'line-color': CORAL, 'line-width': 3.5, 'line-dasharray': [2.2, 2.2], 'line-opacity': ['match', ['get', 'state'], 'next', 0.4, 'done', 0, 0.88] } },
  { id: 'route-done', type: 'line', source: 'route', filter: ['==', ['get', 'state'], 'done'], layout: lineLayout, paint: { 'line-color': GREY, 'line-width': 3, 'line-opacity': 0.4 } },
  { id: 'route-current', type: 'line', source: 'route', filter: ['==', ['get', 'state'], 'current'], layout: lineLayout, paint: { 'line-color': TARGET, 'line-width': 8, 'line-blur': 0.5, 'line-opacity': 1 } },
]

// Step dots: rendered as DOM markers (numbered circles) in markers.js;
// these layers only carry the walk progress. Keep the source list stable.
export const EVENT_COLOR = EVENT
export const GREY_COLOR = GREY
export const ROUTE_COLORS = { TARGET, CORAL, GREY }

// Route line colours for a weather palette (see weatherPalette.js):
// [layerId, paintProperty, value] triples for map.setPaintProperty.
export const routePaint = (palette) => [
  ['route-glow', 'line-color', palette.covered.hex],
  ['route-covered', 'line-color', palette.covered.hex],
  ['route-open', 'line-color', palette.open.hex],
  // The other option (usually the exposed one) takes the weather colour too.
  ['route-alt', 'line-color', palette.open.hex],
  ['route-alt', 'line-opacity', 0.6],
]

// The dot travelling along the current step while walking (stepMover.js).
export const stepMoverLayers = [
  { id: 'step-mover-halo', type: 'circle', source: 'step-mover', paint: { 'circle-radius': 11, 'circle-color': TARGET, 'circle-opacity': 0.3, 'circle-blur': 0.6 } },
  { id: 'step-mover', type: 'circle', source: 'step-mover', paint: { 'circle-radius': 5, 'circle-color': '#FFFFFF', 'circle-stroke-color': TARGET, 'circle-stroke-width': 2.5 } },
]

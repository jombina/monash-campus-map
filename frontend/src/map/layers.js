const OTHER_BUILDING = '#EEEBF8'
const CAMPUS_BUILDING = '#E3DCFF'
const TARGET = '#6C8CFF'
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

// The target building is drawn see-through so the floor plan underneath stays readable.
export const ghostLayer = {
  id: 'campus-target',
  type: 'fill-extrusion',
  source: 'campus',
  filter: isTarget(null),
  paint: { 'fill-extrusion-color': TARGET, 'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-opacity': 0.28 },
}

export const floorFilter = (building, floor) => ['all', ['==', ['get', 'building'], building ?? NONE], ['==', ['get', 'floor'], floor ?? -99]]
export const roomColor = (code) => ['case', ['==', ['get', 'code'], code ?? NONE], TARGET, ['match', ['get', 'kind'], 'elevator', '#D6F5E8', 'stairs', '#D6F5E8', '#F5F2FF']]

export const roomLayers = [
  {
    id: 'rooms-fill',
    type: 'fill',
    source: 'rooms',
    filter: floorFilter(null, null),
    paint: {
      'fill-color': ['case', ['==', ['get', 'code'], ['literal', NONE]], TARGET, ['match', ['get', 'kind'], 'elevator', '#D6F5E8', 'stairs', '#D6F5E8', '#F5F2FF']],
      'fill-opacity': 0.95,
    },
  },
  { id: 'rooms-line', type: 'line', source: 'rooms', filter: floorFilter(null, null), paint: { 'line-color': '#9AA8E8', 'line-width': 0.8 } },
  {
    id: 'rooms-label',
    type: 'symbol',
    source: 'rooms',
    minzoom: 17,
    filter: floorFilter(null, null),
    layout: { 'text-field': ['get', 'code'], 'text-font': ['Noto Sans Regular'], 'text-size': 10, 'text-padding': 1, 'symbol-placement': 'point' },
    paint: { 'text-color': '#3C6090', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.2 },
  },
]

const lineLayout = { 'line-cap': 'round', 'line-join': 'round' }

export const routeLayers = [
  { id: 'route-glow', type: 'line', source: 'route', layout: lineLayout, paint: { 'line-color': TARGET, 'line-width': 16, 'line-blur': 9, 'line-opacity': 0.45 } },
  { id: 'route-line', type: 'line', source: 'route', layout: lineLayout, paint: { 'line-color': '#5575EB', 'line-width': 5 } },
]

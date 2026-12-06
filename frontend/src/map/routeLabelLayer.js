// MapLibre symbol layers for the labels along the active route (features
// from routeLabels.js). Start/end are always drawn and placed first; room
// and shop labels fade in from zoom 18 and give way on collision, so no
// label overlaps another or the start/end pins.

const SOURCE = 'route-labels'
const PILL = 'label-pill'
const PILL_END = 'label-pill-end'
const PIN_BLOCK = 'label-pin-block'
const EMPTY = { type: 'FeatureCollection', features: [] }

// Design tokens (map canvas can't read CSS variables).
const SURFACE = '#FFFFFF'
const LINE = '#E5E7EB'
const INK = '#111827'
const ACCENT = '#3D5CE0'
const RADIUS = 8
// The basemap glyph server has Noto Sans only (no Inter).
const FONT = ['Noto Sans Regular']
const FONT_BOLD = ['Noto Sans Bold']

const ZOOM_IN = 17.5
const ZOOM_FULL = 18
const fadeIn = ['interpolate', ['linear'], ['zoom'], ZOOM_IN, 0, ZOOM_FULL, 1]

// Stretchable rounded pill drawn at 2x for icon-text-fit.
function pillImage(border, borderWidth) {
  const px = 2
  const size = 32 * px
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  const inset = borderWidth * px / 2
  g.beginPath()
  g.roundRect(inset, inset, size - 2 * inset, size - 2 * inset, RADIUS * px)
  g.fillStyle = SURFACE
  g.fill()
  g.lineWidth = borderWidth * px
  g.strokeStyle = border
  g.stroke()
  const mid = [[RADIUS * px + 2, size - RADIUS * px - 2]]
  return {
    data: g.getImageData(0, 0, size, size),
    options: { pixelRatio: px, stretchX: mid, stretchY: mid, content: [RADIUS * px, 4 * px, size - RADIUS * px, size - 4 * px] },
  }
}

function blockImage() {
  const size = 40
  return { width: size, height: size, data: new Uint8Array(size * size * 4) }
}

const pillLayout = (image, font, size) => ({
  'icon-image': image,
  'text-field': ['get', 'label'],
  'icon-text-fit': 'both',
  'icon-text-fit-padding': [2, 6, 2, 6],
  'text-font': font,
  'text-size': size,
  'text-max-width': 12,
})

export function addRouteLabelLayers(map) {
  const pill = pillImage(LINE, 1)
  const pillEnd = pillImage(ACCENT, 1.5)
  map.addImage(PILL, pill.data, pill.options)
  map.addImage(PILL_END, pillEnd.data, pillEnd.options)
  map.addImage(PIN_BLOCK, blockImage())
  map.addSource(SOURCE, { type: 'geojson', data: EMPTY })

  // Added bottom to top; MapLibre places the top layers first, so start/end
  // and the pin blockers win every collision.
  map.addLayer({
    id: 'route-labels-rooms',
    type: 'symbol',
    source: SOURCE,
    minzoom: ZOOM_IN,
    filter: ['in', ['get', 'kind'], ['literal', ['room', 'shop']]],
    layout: {
      ...pillLayout(PILL, FONT, 12),
      'symbol-sort-key': ['get', 'rank'],
      'text-allow-overlap': false,
      'icon-allow-overlap': false,
      'text-padding': 4,
      'text-variable-anchor': ['center', 'top', 'bottom', 'left', 'right'],
      'text-radial-offset': 0.8,
    },
    paint: { 'text-color': INK, 'text-opacity': fadeIn, 'icon-opacity': fadeIn },
  })
  map.addLayer({
    id: 'route-labels-pins',
    type: 'symbol',
    source: SOURCE,
    filter: ['in', ['get', 'kind'], ['literal', ['start', 'end']]],
    layout: { 'icon-image': PIN_BLOCK, 'icon-allow-overlap': true },
  })
  map.addLayer({
    id: 'route-labels-ends',
    type: 'symbol',
    source: SOURCE,
    filter: ['in', ['get', 'kind'], ['literal', ['start', 'end']]],
    layout: {
      ...pillLayout(PILL_END, FONT_BOLD, 13),
      'symbol-sort-key': ['get', 'rank'],
      'text-allow-overlap': true,
      'icon-allow-overlap': true,
      'text-anchor': 'top',
      'text-offset': [0, 1.6],
    },
    paint: { 'text-color': INK },
  })
}

// Show the route's labels; with no route the map's own room codes return.
// While a route shows, the building labels back off (they sit over the route
// line and its dots), and come back once the route clears.
export function setRouteLabels(map, labels) {
  map.getSource(SOURCE)?.setData(labels ?? EMPTY)
  const active = labels?.features?.length > 0
  if (map.getLayer('rooms-label')) map.setLayoutProperty('rooms-label', 'visibility', active ? 'none' : 'visible')
  if (map.getLayer('campus-labels')) {
    map.setLayoutProperty('campus-labels', 'text-size', ['interpolate', ['linear'], ['zoom'], 15.5, active ? 8 : 11, 18, active ? 10 : 15])
    map.setLayoutProperty('campus-labels', 'text-allow-overlap', !active)
    map.setLayoutProperty('campus-labels', 'text-ignore-placement', !active)
  }
}

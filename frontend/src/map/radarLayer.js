// Pure MapLibre helpers for the live rain radar: add/update/remove a raster
// source + layer drawn below the campus buildings and labels.

export const RADAR_SOURCE_ID = 'rain-radar'
export const RADAR_LAYER_ID = 'rain-radar'
export const RADAR_ATTRIBUTION = 'Radar © RainViewer'

const TILE_SIZE = 256
const MAX_TILE_ZOOM = 7
const OPACITY = 0.45
const FADE_MS = 300
const TRANSITION_MS = 600

const belowBuildings = (map) => {
  for (const layer of map.getStyle().layers) {
    if (layer.type === 'fill-extrusion') return layer.id
  }
  return undefined
}

// register(map, frames, { latest }) makes the source + layer exist.
export function addRadar(map, frames) {
  if (!map.getSource(RADAR_SOURCE_ID)) {
    map.addSource(RADAR_SOURCE_ID, {
      type: 'raster',
      tiles: frames.map((f) => f.url),
      tileSize: TILE_SIZE,
      maxzoom: MAX_TILE_ZOOM,
      attribution: RADAR_ATTRIBUTION,
    })
  } else {
    map.getSource(RADAR_SOURCE_ID).setTiles(frames.map((f) => f.url))
  }
  if (!map.getLayer(RADAR_LAYER_ID)) {
    map.addLayer(
      {
        id: RADAR_LAYER_ID,
        type: 'raster',
        source: RADAR_SOURCE_ID,
        paint: {
          'raster-opacity': 0,
          'raster-fade-duration': FADE_MS,
          'raster-resampling': 'linear',
        },
      },
      belowBuildings(map),
    )
  }
}

// swapRadarTiles(map, frames) updates the tile set without flicker.
export function setRadarTiles(map, frames) {
  map.getSource(RADAR_SOURCE_ID)?.setTiles(frames.map((f) => f.url))
}

// Fade the overlay in/out (transition on raster-opacity).
export function setRadarOpacity(map, visible) {
  if (!map.getLayer(RADAR_LAYER_ID)) return
  map.setPaintProperty(RADAR_LAYER_ID, 'raster-opacity-transition', { duration: TRANSITION_MS })
  map.setPaintProperty(RADAR_LAYER_ID, 'raster-opacity', visible ? OPACITY : 0)
}

export function removeRadar(map) {
  if (map.getLayer(RADAR_LAYER_ID)) map.removeLayer(RADAR_LAYER_ID)
  if (map.getSource(RADAR_SOURCE_ID)) map.removeSource(RADAR_SOURCE_ID)
}

// Show/hide "Radar © RainViewer" in the attribution control while the radar
// is on screen. The control renders from options.customAttribution, which
// MapLibre has no public setter for; refreshed via its update entry point.
export function setRadarAttribution(map, on) {
  const control = map.getContainer()?.querySelector('.maplibregl-ctrl-attrib')
  if (!control) return
  const text = RADAR_ATTRIBUTION
  const existing = [...control.querySelectorAll('a, span')].find((el) => el.textContent === text)
  if (on && !existing) control.append(new Text(text))
  else if (!on && existing) existing.remove()
}

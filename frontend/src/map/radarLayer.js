// Pure MapLibre helpers for the live rain radar: add/update/remove a raster
// source + layer drawn below the campus buildings and labels.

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

// One raster source + layer per frame. Animating by setTiles() on a single
// source makes MapLibre 6 reload tiles against an empty template mid-swap
// (console TypeError), so frames are pre-added and only opacity changes.
const frameId = (i) => `${RADAR_LAYER_ID}-${i}`
let frameCount = 0

export function addRadar(map, frames) {
  removeRadar(map)
  frameCount = frames.length
  const before = belowBuildings(map)
  frames.forEach((f, i) => {
    map.addSource(frameId(i), {
      type: 'raster',
      tiles: [f.url],
      tileSize: TILE_SIZE,
      maxzoom: MAX_TILE_ZOOM,
    })
    map.addLayer(
      {
        id: frameId(i),
        type: 'raster',
        source: frameId(i),
        paint: { 'raster-opacity': 0, 'raster-fade-duration': FADE_MS, 'raster-resampling': 'linear' },
      },
      before,
    )
  })
}

export const hasRadar = (map) => frameCount > 0 && !!map.getLayer(frameId(0))

// Show frame `index` (or hide every frame with index = -1).
export function showRadarFrame(map, index, transitionMs = 0) {
  for (let i = 0; i < frameCount; i++) {
    if (!map.getLayer(frameId(i))) continue
    map.setPaintProperty(frameId(i), 'raster-opacity-transition', { duration: transitionMs })
    map.setPaintProperty(frameId(i), 'raster-opacity', i === index ? OPACITY : 0)
  }
}

// Fade the whole overlay out.
export const hideRadar = (map) => showRadarFrame(map, -1, TRANSITION_MS)

export function removeRadar(map) {
  for (let i = 0; i < frameCount; i++) {
    if (map.getLayer(frameId(i))) map.removeLayer(frameId(i))
    if (map.getSource(frameId(i))) map.removeSource(frameId(i))
  }
  frameCount = 0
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

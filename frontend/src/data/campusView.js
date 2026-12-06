export const CAMPUS_CENTER = { lat: 3.0643, lng: 101.6005 }

// Raster basemap from the standalone campus-map.html: Esri World Street Map
// tiles work without an API key and from file:// pages. `maxzoom: 19` makes
// MapLibre overzoom the last real tile level instead of showing Esri's
// "map data not yet available" placeholder tiles past z19.
export const BASEMAP_STYLE = {
  version: 8,
  glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
  sources: {
    esri: {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 19,
      attribution: 'Tiles &copy; Esri &mdash; Source: Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
    },
  },
  layers: [{ id: 'basemap', type: 'raster', source: 'esri' }],
}

// A fix counts as on-campus within this many metres of the centre.
export const ON_CAMPUS_M = 600

// Distance in metres from the campus centre (pure; shared by the ask, route
// and locate orchestrators).
export function metresFromCampus({ lat, lng }) {
  return Math.hypot((lat - CAMPUS_CENTER.lat) * 111320, (lng - CAMPUS_CENTER.lng) * 111320 * Math.cos((lat * Math.PI) / 180))
}

import { skyFor } from './weatherPalette.js'

// Per-weather sky and fog on the MapLibre map (haze fades the distance).
export function applyAtmosphere(map, weather) {
  if (typeof map?.setSky === 'function') map.setSky(skyFor(weather))
}

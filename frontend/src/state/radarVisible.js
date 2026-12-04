// Pure visibility rule for the live rain radar overlay: rainy weather and
// not walking a route step-by-step (the radar is a regional cloud; it must
// not fight the walker's floor view).

const RAINY = new Set(['Rain', 'Thunder', 'Storm', 'Thunderstorm'])

export function radarVisible(weather, walking) {
  return RAINY.has(weather) && !walking
}

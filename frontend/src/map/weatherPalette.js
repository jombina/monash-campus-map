// Pure weather -> look mapping for the map (no MapLibre or deck.gl here).
// Open-air route segments take the weather's colour; covered segments stay
// a calm green in every weather.

const COVERED = { hex: '#10B981', rgb: [16, 185, 129] }

const OPEN = {
  Hot: { hex: '#F97316', rgb: [249, 115, 22], effect: 'pulse' },
  Rain: { hex: '#3B82F6', rgb: [59, 130, 246], effect: 'ripple' },
  Haze: { hex: '#9CA3AF', rgb: [156, 163, 175], effect: 'still' },
  Clear: { hex: '#FF8A7A', rgb: [255, 138, 122], effect: 'still' },
}

export function routePalette(weather) {
  const open = OPEN[weather] ?? OPEN.Clear
  return { covered: COVERED, open }
}

// MapLibre sky/fog per weather: haze fades distant buildings into grey.
const SKY = {
  Haze: { 'sky-color': '#C9CCD2', 'horizon-color': '#D6D8DC', 'fog-color': '#CDD0D5', 'sky-horizon-blend': 0.9, 'horizon-fog-blend': 0.95, 'fog-ground-blend': 0.15, 'atmosphere-blend': 0 },
  Hot: { 'sky-color': '#FFE4C7', 'horizon-color': '#FFF1E0', 'fog-color': '#FFF4E8', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85, 'atmosphere-blend': 0 },
  Rain: { 'sky-color': '#C7CEDD', 'horizon-color': '#E1E6EF', 'fog-color': '#E6EAF1', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.8, 'atmosphere-blend': 0 },
  Clear: { 'sky-color': '#E6EEFF', 'horizon-color': '#F5F7FF', 'fog-color': '#FAFAFA', 'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.5, 'fog-ground-blend': 1, 'atmosphere-blend': 0 },
}

export const skyFor = (weather) => SKY[weather] ?? SKY.Clear

// Glow strength for the open segments at time t (ms): Hot pulses, Rain
// ripples outward, the rest hold still. Returns { alpha 0..1, widthPx }.
export function exposureGlow(effect, t) {
  if (effect === 'pulse') {
    const s = 0.5 + 0.5 * Math.sin((t / 900) * Math.PI * 2)
    return { alpha: 0.25 + 0.35 * s, widthPx: 14 + 6 * s }
  }
  if (effect === 'ripple') {
    const f = (t % 1400) / 1400
    return { alpha: 0.5 * (1 - f), widthPx: 8 + 22 * f }
  }
  return { alpha: 0.18, widthPx: 12 }
}

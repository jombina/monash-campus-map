const roundMetres = (m) => Math.max(0, Math.round(m ?? 0))

// Pure: which option ('covered' | 'fastest') a weather recommends.
// Rain and Hot: the covered option when it has fewer metres in the open.
// Haze: least exposed. Haze drifts in from the sides, so a roofed but
// not-indoor stretch (walkway, bridge) counts as exposed like open air.
// Clear: fastest.
export const exposure = (o, weather) =>
  roundMetres(weather === 'Haze' ? (o.totalMetres ?? 0) - (o.indoorMetres ?? 0) : o.openMetres)

// The word next to exposure(): Haze counts roofed-but-outdoor metres too.
export const exposureWord = (weather) => (weather === 'Haze' ? 'exposed' : 'open')

export function recommendedRoute(options, weather) {
  const { fastest, covered } = options ?? {}
  if (!covered || !fastest || weather === 'Clear') return 'fastest'
  return exposure(covered, weather) < exposure(fastest, weather) ? 'covered' : 'fastest'
}

const HEADLINE = {
  Rain: 'Hujan? Ikut sini.',
  Haze: 'Haze today, stay covered.',
  Hot: 'Panas! Stay in the shade.',
}

// Sheet headline that agrees with the recommended option.
export function compareHeadline(options, weather) {
  if (weather === 'Clear') return 'Two ways to go'
  return recommendedRoute(options, weather) === 'covered' ? HEADLINE[weather] ?? HEADLINE.Hot : 'Fastest is best today.'
}

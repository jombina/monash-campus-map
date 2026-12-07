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

// The Recommended tag says why, by weather. A Fastest pick in Rain, Hot or
// Haze is still the least open / exposed option, so the word holds.
const PICK_TAG = { Haze: 'Least exposed', Rain: 'Least open', Hot: 'Least open', Clear: 'Quickest' }
export const recommendTag = (weather) => PICK_TAG[weather] ?? PICK_TAG.Hot

// Covered only counts as its own option when it differs from Fastest.
export function distinctCovered(options, weather) {
  const { fastest, covered } = options ?? {}
  if (!covered || !fastest) return null
  const same = Math.round(covered.minutes ?? 0) === Math.round(fastest.minutes ?? 0) && exposure(covered, weather) === exposure(fastest, weather)
  return same ? null : covered
}

export function recommendedRoute(options, weather) {
  const { fastest } = options ?? {}
  const covered = distinctCovered(options, weather)
  if (!covered || !fastest || weather === 'Clear') return 'fastest'
  return exposure(covered, weather) < exposure(fastest, weather) ? 'covered' : 'fastest'
}

const HEADLINE = {
  Rain: 'Hujan? Ikut sini.',
  Haze: 'Haze today, stay mostly indoors.',
  Hot: 'Panas! Stay in the shade.',
}

// Sheet headline that agrees with the recommended option.
export function compareHeadline(options, weather) {
  if (!distinctCovered(options, weather)) return weather === 'Clear' ? 'One way to go' : 'Fastest is best today.'
  if (weather === 'Clear') return 'Two ways to go'
  return recommendedRoute(options, weather) === 'covered' ? HEADLINE[weather] ?? HEADLINE.Hot : 'Fastest is best today.'
}

// Card name per weather: in Haze the covered way still has open-sided roofed
// stretches, so it is only "Mostly indoor".
export const optionTitle = (kind, weather) =>
  kind === 'covered' ? (weather === 'Haze' ? 'Mostly indoor' : 'Covered') : 'Fastest'

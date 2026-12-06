import { sampleRouteFor } from '../data/sampleRoutes.js'
import { places, findPlace } from '../data/places.js'
import { optionMinutes } from './tripWalk.js'
import { withLibraryEntrance } from './libraryEntrance.js'

// Judge mode's sample moment (pure data): a hot afternoon, standing
// outside Auditorium 2, where every bundled walk starts.
export const SAMPLE_WEATHER = 'Hot'

const AUD2 = '1000776049'
export const SAMPLE_START = places.find((p) => p.id === AUD2)

// Which option the map draws for a weather: covered unless the sky is clear.
export const previewFor = (weather) => (weather === 'Clear' ? 'fastest' : 'covered')

// Covered walk minutes to a class from the bundled routes (Demo mode's
// stand-in for the live leave-by route call), from the user's origin.
export function sampleWalkMinutes(item, fromId = AUD2, weather = SAMPLE_WEATHER) {
  const to = findPlace(item?.raw?.room ?? item?.raw?.venue ?? '')
  if (!to) return null
  const toId = withLibraryEntrance(to, weather).id
  const r = sampleRouteFor(fromId, toId) ?? sampleRouteFor(AUD2, toId)
  return r ? optionMinutes(r.covered ?? r.fastest) : null
}

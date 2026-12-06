import { sampleRouteFor } from '../data/sampleRoutes.js'
import { places, findPlace } from '../data/places.js'
import { coveredWalkMinutes } from './leaveBy.js'

// Judge mode's sample moment (pure data): a hot afternoon, standing
// outside Auditorium 2, where every bundled walk starts.
export const SAMPLE_WEATHER = 'Hot'

const AUD2 = '1000776049'
export const SAMPLE_START = places.find((p) => p.id === AUD2)

// Which option the map draws for a weather: covered unless the sky is clear.
export const previewFor = (weather) => (weather === 'Clear' ? 'fastest' : 'covered')

// Covered walk minutes from Aud 2 to a class, from the bundled routes (Demo
// mode's stand-in for the live leave-by route call).
export function sampleWalkMinutes(item) {
  const to = findPlace(item?.raw?.room ?? item?.raw?.venue ?? '')
  const r = to ? sampleRouteFor(AUD2, to.id) : null
  return r ? coveredWalkMinutes(r.covered ?? r.fastest) : null
}

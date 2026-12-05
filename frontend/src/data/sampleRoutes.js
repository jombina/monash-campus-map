import aud2Library from './sampleRoutes/aud2-library.json'
import aud2Room6307 from './sampleRoutes/aud2-6307.json'
import aud2MindLink from './sampleRoutes/aud2-mindlink.json'
import b4Library from './sampleRoutes/b4-library.json'

// Routes recorded once from the real GET /route (MazeMap) and bundled, so
// Demo mode shows them with no network. Keyed "fromId>toId".
const ROUTES = [aud2Library, aud2Room6307, aud2MindLink, b4Library]
const BY_PAIR = new Map(ROUTES.map((r) => [`${r.from.placeId}>${r.to.placeId}`, r]))

export const SAMPLE_PAIRS = [...BY_PAIR.keys()].map((k) => k.split('>'))

export function sampleRouteFor(fromId, toId) {
  const hit = BY_PAIR.get(`${fromId}>${toId}`)
  return hit ? structuredClone(hit) : null
}

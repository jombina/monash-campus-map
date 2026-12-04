import { ask } from '../../api/askClient.js'
import { locate } from '../../device/geolocation.js'
import { places, findPlace, nearestPlace } from '../../data/places.js'
import { CAMPUS_CENTER } from '../../data/campusView.js'
import { parseAskPlaces } from '../../search/parseAskPlaces.js'

const ON_CAMPUS_M = 600

const metresFromCampus = ({ lat, lng }) =>
  Math.hypot((lat - CAMPUS_CENTER.lat) * 111320, (lng - CAMPUS_CENTER.lng) * 111320 * Math.cos((lat * Math.PI) / 180))

// A backend place dict ({placeId, name, ...}) mapped onto a routable place.
const knownPlace = (p) => (p?.placeId ? places.find((x) => x.id === String(p.placeId)) ?? null : null)

// Ask orchestration. Routes always come from GET /route (via planRoute);
// the start is never assumed. Outcomes:
//   { status: 'route' }                  RouteCompare shows, user picks
//   { status: 'needStart', to }          ask the user where they are
//   { status: 'needPlace', text }        open place search with their words
export function makeAskActions(dispatch, { planRoute, snapStart }) {
  const resolveStart = async (named) => {
    if (named) return named
    if (snapStart) return snapStart
    const fix = await locate()
    if (!fix || metresFromCampus(fix) > ON_CAMPUS_M) return null
    return { ...nearestPlace(fix.lat, fix.lng), lat: fix.lat, lng: fix.lng }
  }

  const routeAsk = async (from, to, answer = {}) => {
    const options = await planRoute(from, to)
    if (!options) return { status: 'needPlace', text: to?.name ?? '' }
    dispatch({ type: 'askReply', answer: { audioUrl: answer.audioUrl ?? null, options }, trace: answer.trace ?? [] })
    return { status: 'route' }
  }

  const runAsk = async ({ text, audio }) => {
    dispatch({ type: 'busy', busy: 'ask' })
    let res = null
    try {
      res = await ask({ text, audio })
    } catch {
      res = null
    }
    // The prepared backend answer carries a fixed scenario; only trust places the user named.
    const live = res && !res.fallback
    const named = parseAskPlaces(text ?? res?.heard ?? '', places)
    const to = named.to ?? (live ? knownPlace(res.to) : null) ?? findPlace(text ?? '')
    if (!to) {
      dispatch({ type: 'busy', busy: null })
      return { status: 'needPlace', text: text ?? '' }
    }
    const from = await resolveStart(named.from)
    if (!from) {
      dispatch({ type: 'busy', busy: null })
      return { status: 'needStart', to, answer: res ?? {} }
    }
    return routeAsk(from, to, res ?? {})
  }

  return { runAsk, routeAsk }
}

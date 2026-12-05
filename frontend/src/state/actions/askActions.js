import { ask } from '../../api/askClient.js'
import { locate } from '../../device/position.js'
import { places, findPlace, nearestPlace } from '../../data/places.js'
import { metresFromCampus, ON_CAMPUS_M } from '../../data/campusView.js'
import { parseAskPlaces } from '../../search/parseAskPlaces.js'
import { isPreparedQuestion, PREPARED_FROM_ID, PREPARED_TO_ID } from '../../prepared/match.js'
import { failureMessage } from '../failure.js'

const findById = (id) => places.find((p) => p.id === id)

// A backend place dict ({placeId, name, ...}) mapped onto a routable place.
const knownPlace = (p) => (p?.placeId ? findById(String(p.placeId)) ?? null : null)

// Ask orchestration. Routes always come from GET /route (via planRoute);
// the start is never assumed. Outcomes:
//   { status: 'route' }                  RouteCompare shows, user picks
//   { status: 'needStart', to }          ask the user where they are
//   { status: 'needPlace', text }        open place search with their words
//   { status: 'failed', message }        no answer: say why, route nothing
export function makeAskActions(dispatch, { planRoute, snapStart, live }) {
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
    let res
    let offline = false
    try {
      res = await ask({ text, audio })
    } catch {
      offline = !live && isPreparedQuestion(text)
      res = offline ? {} : { ok: false }
    }
    if (res.ok === false) {
      dispatch({ type: 'busy', busy: null })
      return { status: 'failed', message: failureMessage(res) }
    }
    // The prepared question has fixed ends, however it was worded.
    const named = offline
      ? { from: findById(PREPARED_FROM_ID), to: findById(PREPARED_TO_ID) }
      : parseAskPlaces(text ?? res.heard ?? '', places)
    const to = named.to ?? knownPlace(res.to) ?? findPlace(text ?? '')
    if (!to) {
      dispatch({ type: 'busy', busy: null })
      return { status: 'needPlace', text: text ?? '' }
    }
    const from = await resolveStart(named.from)
    if (!from) {
      dispatch({ type: 'busy', busy: null })
      return { status: 'needStart', to, answer: res }
    }
    return routeAsk(from, to, res)
  }

  return { runAsk, routeAsk }
}

import { ask } from '../../api/askClient.js'
import { locate } from '../../device/position.js'
import { places, findPlace, nearestPlace, CANTEEN } from '../../data/places.js'
import { metresFromCampus, ON_CAMPUS_M } from '../../data/campusView.js'
import { parseAskPlaces } from '../../search/parseAskPlaces.js'
import { parseAskWeather } from '../../search/parseAskWeather.js'
import { failureMessage, thrownFailure } from '../failure.js'

const askable = [...places, CANTEEN]
const findById = (id) => askable.find((p) => p.id === id)
const UNCLEAR = "Couldn't tell where to go. Name a room or building."

// A backend place dict ({placeId, name, ...}) mapped onto a routable place.
const knownPlace = (p) => (p?.placeId ? findById(String(p.placeId)) ?? null : null)

// When the words name both places Ask routes at once; otherwise it fills in
// what it found and the user confirms with Find route (routeAsk).
// Routes always come from GET /route (via planRoute). Outcomes:
//   { status: 'confirm', from, to, answer }  open the search sheet filled in
//   { status: 'route' }                      RouteCompare shows, user picks
//   { status: 'failed', message }            no answer: say why, route nothing
export function makeAskActions(dispatch, { planRoute, snapStart, setWeather }) {
  const resolveStart = async (named) => {
    if (named) return named
    if (snapStart) return snapStart
    const fix = await locate()
    if (!fix || metresFromCampus(fix) > ON_CAMPUS_M) return null
    return { ...nearestPlace(fix.lat, fix.lng), lat: fix.lat, lng: fix.lng }
  }

  const routeAsk = async (from, to, answer = {}) => {
    const options = await planRoute(from, to)
    if (!options) return { status: 'confirm', from, to, answer }
    dispatch({ type: 'askReply', answer: { audioUrl: answer.audioUrl ?? null, options }, trace: answer.trace ?? [] })
    return { status: 'route' }
  }

  const confirm = async (named, to, answer) => {
    const from = to ? await resolveStart(named) : named
    dispatch({ type: 'busy', busy: null })
    return { status: 'confirm', from, to, answer }
  }

  const runAsk = async ({ text, audio }) => {
    dispatch({ type: 'busy', busy: 'ask' })
    const typed = parseAskPlaces(text ?? '', askable)
    const said = parseAskWeather(text)
    if (said) setWeather?.(said)
    // A known start (named, or the snapped one as in Judge) is enough to route.
    const start = typed.from ?? snapStart
    if (start && typed.to) return routeAsk(start, typed.to, {})
    if (typed.to) return confirm(typed.from, typed.to, {})
    let res
    try {
      res = await ask({ text, audio })
    } catch (err) {
      res = thrownFailure(err)
    }
    if (res.ok === false) {
      // A start read from the words is still worth filling in.
      if (typed.from) return confirm(typed.from, null, {})
      dispatch({ type: 'busy', busy: null })
      return { status: 'failed', message: failureMessage(res) }
    }
    const named = text ? typed : parseAskPlaces(res.heard ?? '', askable)
    const to = named.to ?? knownPlace(res.to) ?? findPlace(text ?? '')
    const from = named.from ?? knownPlace(res.from)
    if (to || from) return confirm(from, to, res)
    dispatch({ type: 'busy', busy: null })
    return { status: 'failed', message: res.message || UNCLEAR }
  }

  return { runAsk, routeAsk }
}

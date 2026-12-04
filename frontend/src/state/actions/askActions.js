import { ask, askFallback } from '../../api/askClient.js'
import { recommended } from '../routeSteps.js'

// A backend place dict from /ask ({placeId, name, lat, lon, z}) becomes the
// frontend place shape (id/level/lng) so the map and RouteCompare can use it.
function toPlace(place) {
  if (!place?.placeId) return null
  return {
    id: String(place.placeId),
    name: place.name,
    sub: place.sub ?? null,
    lat: place.lat,
    lng: place.lng ?? place.lon,
    level: place.z,
    building: place.building ?? null,
  }
}

// Ask answered with a route plan (options + from/to, same shape as GET
// /route): apply the plan so the map draws it and RouteCompare shows both
// options. An answer without options keeps the current route untouched.
export function makeAskActions(dispatch, weather) {
  const runAsk = async ({ text, audio }) => {
    dispatch({ type: 'busy', busy: 'ask' })
    let res
    try {
      res = await ask({ text, audio })
    } catch {
      res = askFallback()
    }
    const options = res.options?.fastest || res.options?.covered
      ? { fastest: res.options.fastest ?? null, covered: res.options.covered ?? null }
      : null
    const from = toPlace(res.from)
    const to = toPlace(res.to)
    dispatch({
      type: 'ask',
      answer: res,
      from: from ?? undefined,
      to: to ?? undefined,
      options: options ?? undefined,
      chosen: options
        ? (res.chosen === 'covered' || res.chosen === 'fastest' ? res.chosen : recommended(options, weather))
        : undefined,
      source: res.fallback ? 'sample' : 'api',
      trace: res.trace ?? [],
    })
    return res
  }

  return { runAsk }
}

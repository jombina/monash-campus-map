import { route } from '../../api/routeClient.js'
import { findPlace, nearestPlace, CANTEEN } from '../../data/places.js'
import { graphOption } from '../routeSteps.js'

// Routing orchestration: GET /route between two place ids, plus the planFromTo / planToClass /
// planToEvent entry points used by the UI.

export function makeRouteActions(dispatch, weather, snapPosition) {
  const planRoute = async (fromPlace, toPlace) => {
    if (!fromPlace || !toPlace) return null
    dispatch({ type: 'busy', busy: 'route' })
    let res = null
    let source = 'api'
    try {
      res = await route(fromPlace.id, toPlace.id)
    } catch {
      res = null
    }
    if (typeof res?.source === 'string' && res.source.includes('waypoint') && res.nodes?.length > 1) {
      res = { fastest: graphOption(res, fromPlace, toPlace), covered: null }
      source = 'waypoint-graph'
    }
    // No real geometry for this pair: keep the current map rather than draw a fake line.
    if (!res?.fastest?.segments?.length) {
      dispatch({ type: 'busy', busy: null })
      return null
    }
    const options = { fastest: res.fastest, covered: res.covered ?? null }
    // Route compare opens with nothing auto-selected: steps start only
    // after the user taps a card ('choose').
    dispatch({
      type: 'route',
      from: fromPlace,
      to: toPlace,
      options,
      chosen: null,
      source,
      trace: [],
      panel: 'route',
    })
    return options
  }

  const chooseRoute = (chosen) => dispatch({ type: 'choose', chosen })

  // The snapped position becomes the nearest routable place so the map and
  // /route both get real POI endpoints; the exact coordinates are kept too.
  const originFromSnap = () => {
    const p = snapPosition ?? CANTEEN
    const near = nearestPlace(p.lat, p.lng)
    return {
      ...near,
      name: p.description ?? p.name ?? near.name,
      sub: `Level ${p.level ?? near.level ?? 1}`,
      lat: p.lat,
      lng: p.lng,
      level: p.level ?? near.level,
    }
  }

  const planFromTo = async (fromInput, toInput) => {
    const from = fromInput ?? originFromSnap()
    const to = typeof toInput === 'string' ? findPlace(toInput) : toInput
    if (!from || !to) return { ok: false, missing: { from: !from, to: !to } }
    await planRoute(from, to)
    return { ok: true, from, to }
  }

  // Route to a class from This week / next-class tap: resolve its room to a
  // mapped place when possible (real /route), else its coordinates.
  const planToClass = async (cls) => {
    if (!cls) return null
    const dest =
      findPlace(cls.room) ??
      (cls.lat
        ? {
            ...nearestPlace(cls.lat, cls.lng),
            name: cls.room,
            sub: `${cls.building ?? ''} · Level ${cls.level ?? '?'}`,
            lat: cls.lat,
            lng: cls.lng,
            level: cls.level,
            building: cls.building,
          }
        : null)
    if (!dest) return null
    return planRoute(originFromSnap(), dest)
  }

  const planToEvent = async (ev) => {
    if (!ev?.lat) return null
    const dest = {
      ...nearestPlace(ev.lat, ev.lng),
      name: ev.eventName,
      sub: `${ev.venue} · ${ev.building ?? ''}`,
      lat: ev.lat,
      lng: ev.lng,
      level: ev.level ?? 1,
      building: ev.building,
    }
    return planRoute(originFromSnap(), dest)
  }

  return { planRoute, chooseRoute, originFromSnap, planFromTo, planToClass, planToEvent }
}

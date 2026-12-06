import { getRoute } from '../../api/routeSource.js'
import { findPlace, nearestPlace, CANTEEN } from '../../data/places.js'
import { graphOption } from '../routeSteps.js'
import { withLibraryEntrance } from '../libraryEntrance.js'
import { routableOrigin } from '../routableOrigin.js'

// Routing orchestration: GET /route between two place ids, plus the planFromTo / planToClass
// entry points used by the UI.

export function makeRouteActions(dispatch, weather, snapPosition) {
  // A walk to the Library uses the Level 1 entrance when Clear (shortest
  // way) and Level 3 via the bridge in the covered weathers.
  const planRoute = async (fromPlace, toPlace, { panel = 'route' } = {}) => {
    const from = withLibraryEntrance(fromPlace, weather)
    const to = withLibraryEntrance(toPlace, weather)
    if (!from || !to) return null
    if (from.id === to.id) {
      dispatch({ type: 'notice', notice: `You're already at ${toPlace.name}` })
      return null
    }
    dispatch({ type: 'busy', busy: 'route' })
    let res = null
    let source = 'api'
    try {
      res = await getRoute(from.id, to.id)
    } catch {
      res = null
    }
    if (typeof res?.source === 'string' && res.source.includes('waypoint') && res.nodes?.length > 1) {
      res = { fastest: graphOption(res, from, to), covered: null }
      source = 'waypoint-graph'
    }
    // No real geometry for this pair: keep the current map rather than draw a fake line.
    if (!res?.fastest?.segments?.length) {
      dispatch({ type: 'fail', notice: "Couldn't draw that walk. Try again." })
      return null
    }
    const options = { fastest: res.fastest, covered: res.covered ?? null }
    // Route compare opens with nothing auto-selected: steps start only
    // after the user taps a card ('choose').
    dispatch({
      type: 'route',
      from,
      to,
      options,
      chosen: null,
      source,
      trace: [],
      panel,
      asked: { from: fromPlace, to: toPlace },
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
    const from = routableOrigin(fromInput, originFromSnap) ?? originFromSnap()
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

  return { planRoute, chooseRoute, originFromSnap, planFromTo, planToClass }
}

import { getRoute } from '../../api/routeSource.js'
import { findPlace, nearestPlace, CANTEEN } from '../../data/places.js'
import { graphOption } from '../routeSteps.js'
import { optionEnds } from '../libraryEntrance.js'
import { routableOrigin } from '../routableOrigin.js'
import { coveredStops, joinedOption, leastOpenLeg } from '../coveredWaypoint.js'
import { sampleRouteFor } from '../../data/sampleRoutes.js'

// Routing orchestration: GET /route between two place ids, plus the planFromTo / planToClass
// entry points used by the UI.

export function makeRouteActions(dispatch, weather, snapPosition) {
  // Each option routes its own Library end: Fastest to the Level 1
  // entrance, Covered to Level 3 over the bridge (optionEnds).
  const fetchOption = async ({ from, to }) => {
    let res = null
    try {
      res = await getRoute(from.id, to.id)
    } catch {
      return null
    }
    if (typeof res?.source === 'string' && res.source.includes('waypoint') && res.nodes?.length > 1) {
      return { fastest: graphOption(res, from, to), covered: null, source: 'waypoint-graph' }
    }
    return res
  }

  // Covered from an outdoor spot by B3 goes in through B3 and over the
  // Level 3 bridge: MazeMap legs through each stop list, the driest kept
  // only when it leaves fewer metres in the open than the option there.
  const viaCovered = async ({ from, to }, fastest, covered) => {
    const plans = coveredStops(from, to)
    if (!plans.length || sampleRouteFor(from.id, to.id)) return covered
    const joins = await Promise.all(
      plans.map(async (stops) => {
        const points = [from, ...stops, to]
        const legs = await Promise.all(points.slice(1).map((p, i) => fetchOption({ from: points[i], to: p })))
        const picked = legs.map(leastOpenLeg)
        return picked.every(Boolean) ? joinedOption(...picked) : null
      }),
    )
    const joined = joins.filter(Boolean).reduce((a, b) => (!a || b.openMetres < a.openMetres ? b : a), null)
    const best = covered ?? fastest
    return joined && joined.openMetres < (best?.openMetres ?? Infinity) ? joined : covered
  }

  const planRoute = async (fromPlace, toPlace, { panel = 'route' } = {}) => {
    const ends = optionEnds(fromPlace, toPlace)
    const { from, to } = ends.covered
    if (!from || !to) return null
    if (ends.fastest.from.id === ends.fastest.to.id || from.id === to.id) {
      dispatch({ type: 'notice', notice: `You're already at ${toPlace.name}` })
      return null
    }
    dispatch({ type: 'busy', busy: 'route' })
    const split = ends.fastest.from.id !== from.id || ends.fastest.to.id !== to.id
    const [fast, cov] = split
      ? await Promise.all([fetchOption(ends.fastest), fetchOption(ends.covered)])
      : await fetchOption(ends.covered).then((r) => [r, r])
    // No real geometry for this pair: keep the current map rather than draw a fake line.
    if (!fast?.fastest?.segments?.length) {
      dispatch({ type: 'fail', notice: 'No mapped walk between these two places yet. Pick another start or end.' })
      return null
    }
    const covered = await viaCovered(ends.covered, fast.fastest, cov?.covered ?? null)
    const options = { fastest: fast.fastest, covered }
    const source = fast.source === 'waypoint-graph' ? 'waypoint-graph' : 'api'
    // Route compare opens with nothing auto-selected: steps start only
    // after the user taps a card ('choose').
    dispatch({
      type: 'route',
      from,
      to,
      ends,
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

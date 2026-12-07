import { locate } from '../../device/position.js'
import { nearestPlace } from '../../data/places.js'
import { metresFromCampus, ON_CAMPUS_M } from '../../data/campusView.js'

// "Where am I" orchestration: one GPS fix, snapped to the nearest real
// campus place. On campus it lands directly; off campus or without GPS the
// locate sheet ("Where are you now?") opens instead. The photo fallback is
// run by the caller through the existing snap flow.

// An outdoor spot has no block to name, so the toast names the spot.
const nearLabel = (p) => (p.building && p.building !== 'Outdoor' ? p.building : p.name)

export function makeLocateActions(dispatch) {
  const locateMe = async () => {
    dispatch({ type: 'busy', busy: 'locate' })
    const fix = await locate()
    if (fix && metresFromCampus(fix) <= ON_CAMPUS_M) {
      const near = nearestPlace(fix.lat, fix.lng)
      dispatch({
        type: 'locate',
        position: {
          ...near,
          name: near.name,
          lat: fix.lat,
          lng: fix.lng,
          level: near.level,
          building: near.building,
        },
        notice: `You're near ${nearLabel(near)}`,
      })
      return { status: 'placed', place: near }
    }
    dispatch({ type: 'busy', busy: null })
    dispatch({ type: 'panel', panel: 'locate' })
    return { status: 'pick' }
  }

  // Manual pick from the locate sheet doubles as the snapped position so the
  // route flows treat it like any other origin.
  const choosePlace = (place) => {
    dispatch({ type: 'locate', position: place, notice: `You're near ${nearLabel(place)}` })
    return place
  }

  // A start set by the app itself (Judge mode's sample spot): no toast.
  const placeStart = (place) => {
    dispatch({ type: 'locate', position: place })
    return place
  }

  return { locateMe, choosePlace, placeStart }
}

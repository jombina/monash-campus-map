import { locate } from '../../device/position.js'
import { nearestPlace } from '../../data/places.js'
import { classifyFix } from '../modeStart.js'
import { sampleMoment, SAMPLE_WEATHER } from '../sampleMoment.js'

// What each mode does when it opens.
// Demo: the sample hot-afternoon moment, fully prepared, no live calls.
// User: one GPS fix; on campus it becomes the start, far away the map stays
// on campus with a toast; an empty timetable then prompts Snap.
export function startSample(trip) {
  const m = sampleMoment()
  trip.applyTimetable(m.timetable)
  trip.setWeatherMode(SAMPLE_WEATHER)
  trip.showRoute(m.from, m.to, m.options)
}

export async function startUser(trip, isCurrent) {
  const fix = await locate()
  if (!isCurrent()) return
  const where = classifyFix(fix)
  if (where === 'onCampus') {
    trip.choosePlace({ ...nearestPlace(fix.lat, fix.lng), lat: fix.lat, lng: fix.lng })
  } else if (where === 'far') {
    trip.setNotice('Showing Monash Malaysia')
  }
  if (!trip.timetable?.length) trip.openPanel('snap')
}

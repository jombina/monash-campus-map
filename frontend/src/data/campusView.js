export const CAMPUS_CENTER = { lat: 3.0643, lng: 101.6005 }
export const BASEMAP_STYLE = 'https://tiles.openfreemap.org/styles/positron'

// A fix counts as on-campus within this many metres of the centre.
export const ON_CAMPUS_M = 600

// Distance in metres from the campus centre (pure; shared by the ask, route
// and locate orchestrators).
export function metresFromCampus({ lat, lng }) {
  return Math.hypot((lat - CAMPUS_CENTER.lat) * 111320, (lng - CAMPUS_CENTER.lng) * 111320 * Math.cos((lat * Math.PI) / 180))
}

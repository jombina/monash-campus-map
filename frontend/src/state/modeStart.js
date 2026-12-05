import { metresFromCampus, ON_CAMPUS_M } from '../data/campusView.js'

// Further than this from the campus centre, User mode stops following GPS
// and just shows the campus.
export const FAR_FROM_CAMPUS_M = 1500

// Pure: one GPS fix -> 'onCampus' | 'near' | 'far' | 'none'.
export function classifyFix(fix) {
  if (!fix) return 'none'
  const m = metresFromCampus(fix)
  if (m <= ON_CAMPUS_M) return 'onCampus'
  return m > FAR_FROM_CAMPUS_M ? 'far' : 'near'
}

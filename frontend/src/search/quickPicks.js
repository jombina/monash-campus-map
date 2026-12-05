import { parseAskPlaces } from './parseAskPlaces.js'
import { withCanteen } from './withCanteen.js'

const QUICK = ['auditorium 2', 'library', 'canteen', '6307']

export function quickPicks(places) {
  return QUICK.map((q) => parseAskPlaces(q, withCanteen(places)).to).filter(Boolean)
}

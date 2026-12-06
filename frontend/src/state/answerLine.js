import { roundMetres } from '../ui/format/routeLabel.js'
import { recommendedRoute } from './recommend.js'

// One plain line per weather for the route on screen (pure). The open-air
// metres are returned separately so the UI can count them to the new value.
const WHERE = { Hot: 'in the sun', Rain: 'in the rain', Haze: 'in the haze', Clear: 'outside' }

const bridgeName = (via) => /Level \d+ bridge/.exec(typeof via === 'string' ? via : via?.name ?? '')?.[0] ?? 'covered way'

// `chosen` is the option on screen; the line describes it. With none chosen
// it describes the one recommendedRoute picks for the weather.
export function answerLine(weather, options, chosen = null) {
  const { fastest, covered } = options ?? {}
  if (!fastest) return null
  const pick = chosen === 'covered' && covered ? 'covered' : chosen === 'fastest' ? 'fastest' : recommendedRoute(options, weather)
  if (pick === 'covered') {
    return { before: `Take the ${bridgeName(covered.via)}, `, metres: roundMetres(covered.openMetres), after: ` m ${WHERE[weather] ?? WHERE.Hot}` }
  }
  if (weather === 'Clear') return { before: 'Clear sky, fastest way, ', metres: roundMetres(fastest.openMetres), after: ` m ${WHERE.Clear}` }
  // No better covered way: say whether the fastest one is already indoors.
  const open = roundMetres(fastest.openMetres)
  return { before: open === 0 ? 'All indoors, ' : 'Fastest way, ', metres: open, after: ` m ${WHERE[weather] ?? WHERE.Hot}` }
}

export const answerText = (a) => (a ? `${a.before}${a.metres}${a.after}` : '')

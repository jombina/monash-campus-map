import { roundMetres } from '../ui/format/routeLabel.js'

// One plain line per weather for the route on screen (pure). The open-air
// metres are returned separately so the UI can count them to the new value.
const WHERE = { Hot: 'in the sun', Rain: 'in the rain', Haze: 'in the haze', Clear: 'outside' }

const bridgeName = (via) => /Level \d+ bridge/.exec(typeof via === 'string' ? via : via?.name ?? '')?.[0] ?? 'covered way'

export function answerLine(weather, options) {
  const { fastest, covered } = options ?? {}
  if (!fastest) return null
  if (weather !== 'Clear' && covered && roundMetres(covered.openMetres) < roundMetres(fastest.openMetres)) {
    return { before: `Take the ${bridgeName(covered.via)}, `, metres: roundMetres(covered.openMetres), after: ` m ${WHERE[weather] ?? WHERE.Hot}` }
  }
  if (weather === 'Clear') return { before: 'Clear sky, fastest way, ', metres: roundMetres(fastest.openMetres), after: ` m ${WHERE.Clear}` }
  // No better covered way: say whether the fastest one is already indoors.
  const open = roundMetres(fastest.openMetres)
  return { before: open === 0 ? 'All indoors, ' : 'Fastest way, ', metres: open, after: ` m ${WHERE[weather] ?? WHERE.Hot}` }
}

export const answerText = (a) => (a ? `${a.before}${a.metres}${a.after}` : '')

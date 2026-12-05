import { roundTo5, wholeMinutes } from '../ui/format/routeLabel.js'

// One plain line per weather for the route on screen (pure).
const WHERE = { Hot: 'in the sun', Rain: 'in the rain', Haze: 'in the haze', Clear: 'outside' }

const bridgeName = (via) => /Level \d+ bridge/.exec(typeof via === 'string' ? via : via?.name ?? '')?.[0] ?? 'covered way'

export function answerLine(weather, options) {
  const { fastest, covered } = options ?? {}
  if (!fastest) return null
  if (weather !== 'Clear' && covered && roundTo5(covered.openMetres) < roundTo5(fastest.openMetres)) {
    return `Take the ${bridgeName(covered.via)}, ${roundTo5(covered.openMetres)} m ${WHERE[weather] ?? WHERE.Hot}`
  }
  return `Clear sky, go the fastest way, ${wholeMinutes(fastest.minutes)} min`
}

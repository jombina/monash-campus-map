import { knownBridge } from '../../data/bridges.js'
import { placeName } from './placeName.js'
import { exposure, exposureWord, recommendedRoute } from '../../state/recommend.js'

export const roundMetres = (m) => Math.max(0, Math.round(m ?? 0))

export const wholeMinutes = (min) => Math.max(1, Math.round(min ?? 0))

export const routeLabel = (option, weather = 'Clear') =>
  `${wholeMinutes(option?.minutes)} min · ${exposure(option ?? {}, weather)} m ${exposureWord(weather)}`

const EXPOSURE = { Rain: 'in the rain', Haze: 'exposed', Hot: 'in the sun', Clear: 'in the open' }

// A known bridge by name; any other covered way stays generic.
export const viaName = (via) => knownBridge(via)?.label ?? 'covered way'

// Spoken/written reply built from the real /route numbers.
export function routeSummary(options, { to, weather = 'Clear' } = {}) {
  const { covered, fastest } = options ?? {}
  if (!fastest) return ''
  const where = EXPOSURE[weather] ?? EXPOSURE.Clear
  const place = to?.name ? ` to ${placeName(to.name) ?? to.name}` : ''
  if (recommendedRoute(options, weather) === 'covered') {
    const extra = wholeMinutes(covered.minutes) - wholeMinutes(fastest.minutes)
    const cost = extra > 0 ? `+${extra} min, ` : ''
    return `Take the ${viaName(covered.via)}${place}. ${cost}${exposure(covered, weather)} m ${where} instead of ${exposure(fastest, weather)} m. Jom!`
  }
  return `Fastest way${place}: ${wholeMinutes(fastest.minutes)} min, ${exposure(fastest, weather)} m ${where}.`
}

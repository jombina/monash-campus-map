export const roundTo5 = (m) => Math.max(0, Math.round((m ?? 0) / 5) * 5)

export const wholeMinutes = (min) => Math.max(1, Math.round(min ?? 0))

export const routeLabel = (option, openMetres = option?.openMetres) =>
  `${wholeMinutes(option?.minutes)} min · ${roundTo5(openMetres)} m open`

// Spoken/written reply built from the real /route numbers.
export function routeSummary(options) {
  const part = (label, o, tail) => `${label}: ${wholeMinutes(o.minutes)} min, ${roundTo5(o.openMetres)} m${tail}`
  const out = []
  if (options?.covered) out.push(part('Covered', options.covered, ' in the open'))
  if (options?.fastest) out.push(part('Fastest', options.fastest, options.covered ? '' : ' in the open'))
  return out.length ? `${out.join('. ')}.` : ''
}

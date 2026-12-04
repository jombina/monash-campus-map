export const roundTo5 = (m) => Math.max(0, Math.round((m ?? 0) / 5) * 5)

export const wholeMinutes = (min) => Math.max(1, Math.round(min ?? 0))

export const routeLabel = (option, openMetres = option?.openMetres) =>
  `${wholeMinutes(option?.minutes)} min · ${roundTo5(openMetres)} m open`

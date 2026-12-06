const FLOOR_ICONS = new Set(['elevator', 'stairs'])

export function routeSummary(option, steps) {
  const minutes = Math.max(1, Math.round(option?.minutes ?? 0))
  const metres = Math.max(0, Math.round(option?.totalMetres ?? 0))
  const floors = (steps ?? []).filter((s) => FLOOR_ICONS.has(s.icon)).length
  const parts = [`${minutes} min`, `${metres} m`]
  if (floors > 0) parts.push(`${floors} floor change${floors === 1 ? '' : 's'}`)
  return parts.join(' · ')
}

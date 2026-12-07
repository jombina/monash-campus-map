// Pure: a route's own step wording, read from its data (`option.stepWording`),
// laid over the built steps. Used where a walked route names landmarks the
// map data cannot ("between 9307 and 9308"). Each rule replaces `count`
// steps from index `at` with one step titled `title`; "{m}" is the merged
// walk's metres. Rules apply only while the built steps still number
// `steps`, so a data change falls back to the general wording.

const metres = (m) => `${Math.max(1, Math.round(m))} m`
const chipMetres = (s) => Number(/^(\d+) m$/.exec(s.chip ?? '')?.[1] ?? 0)

export function applyStepWording(steps, wording) {
  if (!wording || steps.length !== wording.steps) return steps
  const out = [...steps]
  for (const { at, count, title } of [...wording.rules].sort((a, b) => b.at - a.at)) {
    const group = out.slice(at, at + count)
    const m = group.reduce((sum, s) => sum + chipMetres(s), 0)
    const points = group.flatMap((s, i) => (i ? s.points.slice(1) : s.points))
    out.splice(at, count, { ...group[0], title: title.replace('{m}', metres(m)), chip: m ? metres(m) : group[0].chip, points })
  }
  return out
}

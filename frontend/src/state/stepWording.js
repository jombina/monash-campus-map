// Pure: a route's own step wording, read from its data (`option.stepWording`),
// laid over the built steps. Used where a walked route names landmarks the
// map data cannot ("between 9307 and 9308"). Rules apply only while the
// built steps still number `steps`, so a data change falls back to the
// general wording. "{m}" in a title is that step's walk metres: the built
// chips for a merge, the cut line's length for a split.
//
// Rule kinds, each indexed into the built steps:
//   { at, title, icon }              retitle one step (icon optional)
//   { at, count, title }             merge `count` steps into one
//   { at, split: [{ title, until }, { title }] }
//                                    cut one step's line at the vertex `until`
//   { after, lift: title, chip }     add a lift step between two steps: one
//                                    point, the lift on the floor it rides to

import { metresBetween } from './pathLegs.js'

const metres = (m) => `${Math.max(1, Math.round(m))} m`
const lineMetres = (points) => points.slice(1).reduce((sum, p, i) => sum + metresBetween(points[i], p), 0)
const same = (p, [lng, lat]) => Math.abs(p.lng - lng) < 1e-7 && Math.abs(p.lat - lat) < 1e-7

const chipMetres = (s) => Number(/^(\d+) m$/.exec(s.chip ?? '')?.[1] ?? 0)

const walkStep = (base, title, points, m, icon = base.icon) => {
  return { ...base, icon, title: title.replace('{m}', metres(m)), chip: m ? metres(m) : base.chip, point: points[0] ?? base.point, points }
}

function applyRule(out, rule) {
  if (rule.lift) {
    const at = out[rule.after + 1].points[0] ?? out[rule.after].points.at(-1)
    out.splice(rule.after + 1, 0, { ...out[rule.after], icon: 'elevator', title: rule.lift, chip: rule.chip, chipBg: 'lavender', covered: true, point: at, points: at ? [at] : [] })
    return
  }
  if (rule.split) {
    const s = out[rule.at]
    const cut = s.points.findIndex((p) => same(p, rule.split[0].until))
    if (cut <= 0) return
    const first = walkStep(s, rule.split[0].title, s.points.slice(0, cut + 1), lineMetres(s.points.slice(0, cut + 1)))
    const second = walkStep(s, rule.split[1].title, s.points.slice(cut), lineMetres(s.points.slice(cut)))
    out.splice(rule.at, 1, first, second)
    return
  }
  const group = out.slice(rule.at, rule.at + (rule.count ?? 1))
  const points = group.flatMap((s, i) => (i ? s.points.slice(1) : s.points))
  out.splice(rule.at, group.length, walkStep(group[0], rule.title, points, group.reduce((sum, g) => sum + chipMetres(g), 0), rule.icon))
}

// Later positions first, so earlier indices still name the built steps.
const position = (r) => (r.lift ? r.after + 0.5 : r.at)

export function applyStepWording(steps, wording) {
  if (!wording || steps.length !== wording.steps) return steps
  const out = [...steps]
  for (const rule of [...wording.rules].sort((a, b) => position(b) - position(a))) applyRule(out, rule)
  return out
}

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildSteps } from '../state/routeSteps.js'
import { DEMO_PLACES } from '../data/places.js'
import { SAMPLE_PAIRS, sampleRouteFor } from '../data/sampleRoutes.js'
import { currentLegPoints, pointAlong, withStepStates } from './stepFocus.js'
import { stepLines } from './toGeoJson.js'

const byId = (id) => DEMO_PLACES.find((p) => p.id === id)
const finite = (p) => Number.isFinite(p?.lng) && Number.isFinite(p?.lat)

// Every bundled pair, both cards: each step has a highlight or a dot, a
// finite camera leg, and a finite moving dot along it.
test('every bundled route yields a highlight and a finite camera leg per step', () => {
  let checked = 0
  for (const [fromId, toId] of SAMPLE_PAIRS) {
    const res = sampleRouteFor(fromId, toId)
    for (const kind of ['fastest', 'covered']) {
      const { steps } = buildSteps(res[kind], byId(fromId), byId(toId))
      assert.ok(steps.length > 0, `${fromId}>${toId} ${kind}: no steps`)
      for (let i = 0; i < steps.length; i++) {
        const label = `${fromId}>${toId} ${kind} step ${i + 1}`
        const s = steps[i]
        const hasLine = stepLines(withStepStates(steps, i, false)).features.some((f) => f.properties.state === 'current')
        assert.ok(hasLine || finite(s.point) || s.points?.length === 1, `${label}: no highlight`)
        const isLast = i === steps.length - 1
        const leg = currentLegPoints(steps, i, false)
        if (!isLast || s.points?.length) {
          assert.ok(leg?.length, `${label}: no camera leg`)
          assert.ok(leg.every(finite), `${label}: NaN in camera leg`)
          for (const t of [0, 0.5, 1]) assert.ok(finite(pointAlong(leg, t)), `${label}: NaN dot`)
        }
        checked++
      }
    }
  }
  assert.ok(checked > 42)
})

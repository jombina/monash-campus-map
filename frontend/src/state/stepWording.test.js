import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyStepWording } from './stepWording.js'

const p = (lng, lat, floor = 3) => ({ lng, lat, floor })
const s = (title, chip, points) => ({ title, chip, point: points[0], points })
const A = p(101.6, 3.064), B = p(101.6001, 3.064), C = p(101.6001, 3.0641), D = p(101.6001, 3.0641, 1)
const built = [s('Leave', '11 m', [A, B]), s('Turn left, walk 11 m', '11 m', [B, C]), s('Turn left again', '8 m', [D, p(101.6002, 3.0641, 1)])]

test('merged steps add their chip metres and join their lines', () => {
  const out = applyStepWording(built, { steps: 3, rules: [{ at: 0, count: 2, title: 'Walk {m}' }] })
  assert.equal(out[0].title, 'Walk 22 m')
  assert.deepEqual(out[0].points, [A, B, C])
})

test('a split cuts the line at the named vertex and measures each part', () => {
  const merged = [s('Leave', '22 m', [A, B, C]), built[2]]
  const out = applyStepWording(merged, { steps: 2, rules: [{ at: 0, split: [{ title: 'Out {m}', until: [B.lng, B.lat] }, { title: 'Then {m}' }] }] })
  assert.deepEqual(out.map((x) => x.title), ['Out 11 m', 'Then 11 m', 'Turn left again'])
  assert.deepEqual(out[1].points, [B, C])
})

test('a lift step is the lift on the floor it rides to', () => {
  const out = applyStepWording(built, { steps: 3, rules: [{ after: 1, lift: 'Take the lift down', chip: 'Lv 1' }] })
  assert.equal(out.length, 4)
  assert.equal(out[2].title, 'Take the lift down')
  assert.deepEqual(out[2].points, [D])
})

test('a step count other than the data expects keeps the built wording', () => {
  assert.equal(applyStepWording(built, { steps: 4, rules: [{ at: 0, title: 'x' }] }), built)
  assert.equal(applyStepWording(built, undefined), built)
})

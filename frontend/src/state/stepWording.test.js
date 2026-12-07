import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyStepWording } from './stepWording.js'

const s = (title, chip, points) => ({ title, chip, points })
const built = [s('Leave', '4 m', [1, 2]), s('Turn left, walk 14 m', '14 m', [2, 3]), s('Turn left again, walk 8 m', '8 m', [3, 4])]

test('merged steps add their metres and join their lines', () => {
  const out = applyStepWording(built, { steps: 3, rules: [{ at: 1, count: 2, title: 'Left twice, {m}' }] })
  assert.equal(out.length, 2)
  assert.equal(out[1].title, 'Left twice, 22 m')
  assert.equal(out[1].chip, '22 m')
  assert.deepEqual(out[1].points, [2, 3, 4])
})

test('a step count other than the data expects keeps the built wording', () => {
  assert.equal(applyStepWording(built, { steps: 4, rules: [{ at: 0, count: 1, title: 'x' }] }), built)
  assert.equal(applyStepWording(built, undefined), built)
})

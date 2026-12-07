import test from 'node:test'
import assert from 'node:assert/strict'
import { sampleRouteFor } from '../data/sampleRoutes.js'
import { exposure, recommendedRoute } from './recommend.js'
import { answerLine, answerText } from './answerLine.js'
import { routeLabel, routeSummary } from '../ui/format/routeLabel.js'

// Aud 2 -> Library: Fastest is the Level 1 entrance walk, Covered the Level 3 bridge.
const options = {
  fastest: sampleRouteFor('1000776049', '1000774553').fastest,
  covered: sampleRouteFor('1000776049', '1000774330').covered,
}

test('Haze shows exposed metres (total minus indoor) for both options', () => {
  assert.equal(routeLabel(options.fastest, 'Haze'), '2 min · 67 m exposed')
  assert.equal(routeLabel(options.covered, 'Haze'), '5 min · 22 m exposed')
  assert.equal(recommendedRoute(options, 'Haze'), 'covered')
  assert.equal(answerText(answerLine('Haze', options)), 'Take the Level 3 bridge, 22 m exposed')
  assert.match(routeSummary(options, { weather: 'Haze' }), /22 m exposed instead of 67 m/)
})

test('Rain, Hot and Clear keep open metres', () => {
  for (const w of ['Rain', 'Hot', 'Clear']) {
    assert.equal(routeLabel(options.fastest, w), '2 min · 5 m open')
    assert.equal(exposure(options.covered, w), 0)
  }
})

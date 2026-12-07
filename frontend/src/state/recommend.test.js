import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sampleRouteFor } from '../data/sampleRoutes.js'
import { LIBRARY_L1, LIBRARY_L3 } from '../data/places.js'
import { recommendedRoute, compareHeadline } from './recommend.js'
import { answerLine } from './answerLine.js'
import { routeSummary } from '../ui/format/routeLabel.js'

const AUD2 = '1000776049'
const trip = (weather) => sampleRouteFor(AUD2, (weather === 'Clear' ? LIBRARY_L1 : LIBRARY_L3).id)

for (const [weather, want] of [['Rain', 'covered'], ['Hot', 'covered'], ['Haze', 'covered'], ['Clear', 'fastest']]) {
  test(`Aud 2 to Library, ${weather}: ${want} is recommended and every line agrees`, () => {
    const options = trip(weather)
    assert.equal(recommendedRoute(options, weather), want)
    const line = answerLine(weather, options)
    const summary = routeSummary(options, { weather })
    const head = compareHeadline(options, weather)
    if (want === 'covered') {
      assert.match(line.before, /Level 3 bridge/)
      assert.match(summary, /Level 3 bridge/)
      assert.doesNotMatch(head, /Fastest|Two ways/)
    } else {
      assert.doesNotMatch(line.before, /bridge/)
      assert.doesNotMatch(summary, /bridge/)
    }
  })
}

const opt = (total, indoor, open) => ({ totalMetres: total, indoorMetres: indoor, openMetres: open, minutes: 2 })

test('Haze counts a roofed but not-indoor walkway as exposed', () => {
  const options = { fastest: opt(100, 50, 5), covered: opt(150, 140, 0) }
  assert.equal(recommendedRoute(options, 'Haze'), 'covered')
  const walkway = { fastest: opt(100, 90, 5), covered: opt(150, 60, 0) }
  assert.equal(recommendedRoute(walkway, 'Haze'), 'fastest')
  assert.equal(recommendedRoute(walkway, 'Rain'), 'covered')
})

test('fastest wins in rain and heat when covered saves no open metres, and every line agrees', () => {
  const options = { fastest: opt(100, 100, 0), covered: { ...opt(150, 150, 0), via: 'B6A–B7 Level 3 bridge' } }
  for (const w of ['Rain', 'Hot']) {
    assert.equal(recommendedRoute(options, w), 'fastest')
    assert.doesNotMatch(answerLine(w, options).before, /bridge/)
    assert.doesNotMatch(routeSummary(options, { weather: w }), /bridge/)
    assert.equal(compareHeadline(options, w), 'Fastest is best today.')
  }
})

test('a Level 1 covered way is never called a bridge', () => {
  const options = { fastest: opt(200, 25, 175), covered: { ...opt(210, 73, 137), via: { id: 'bridge-b5-b4-l1', name: 'B5-B4 Level 1 bridge' } } }
  assert.equal(answerLine('Hot', options).before, 'Take the covered way, ')
  assert.doesNotMatch(routeSummary(options, { weather: 'Hot' }), /bridge/)
})

test('a Covered option identical to Fastest is not its own option', async () => {
  const { distinctCovered, compareHeadline } = await import('./recommend.js')
  const r = { minutes: 3, openMetres: 0, totalMetres: 200, indoorMetres: 0 }
  const same = { fastest: r, covered: { ...r } }
  assert.equal(distinctCovered(same, 'Rain'), null)
  assert.equal(compareHeadline(same, 'Rain'), 'Fastest is best today.')
  const diff = { fastest: { ...r, openMetres: 80 }, covered: { ...r, minutes: 5 } }
  assert.equal(distinctCovered(diff, 'Rain'), diff.covered)
})

test('option names per weather: Covered is "Mostly indoor" only in Haze', async () => {
  const { optionTitle } = await import('./recommend.js')
  for (const w of ['Clear', 'Rain', 'Hot']) assert.equal(optionTitle('covered', w), 'Covered')
  assert.equal(optionTitle('covered', 'Haze'), 'Mostly indoor')
  for (const w of ['Clear', 'Rain', 'Hot', 'Haze']) assert.equal(optionTitle('fastest', w), 'Fastest')
})

test('the Recommended tag says why, per weather', async () => {
  const { recommendTag } = await import('./recommend.js')
  assert.equal(recommendTag('Haze'), 'Least exposed')
  assert.equal(recommendTag('Rain'), 'Least open')
  assert.equal(recommendTag('Hot'), 'Least open')
  assert.equal(recommendTag('Clear'), 'Quickest')
})

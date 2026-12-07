import test from 'node:test'
import assert from 'node:assert/strict'
import { answerLine, answerText } from './answerLine.js'

const options = {
  fastest: { openMetres: 120 },
  covered: { openMetres: 0, via: { id: 'bridge-b6a-b7-l3', name: 'B6A–B7 Level 3 bridge' } },
}

test('the banner describes the selected option', () => {
  assert.equal(answerText(answerLine('Hot', options, 'fastest')), 'Fastest way, 120 m in the sun')
  assert.equal(answerText(answerLine('Hot', options, 'covered')), 'Take the Level 3 bridge, 0 m in the sun')
})

test('with nothing selected it recommends for the weather', () => {
  assert.equal(answerText(answerLine('Hot', options)), 'Take the Level 3 bridge, 0 m in the sun')
  assert.equal(answerText(answerLine('Clear', options)), 'Clear sky, fastest way, 120 m outside')
})

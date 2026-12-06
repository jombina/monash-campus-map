import test from 'node:test'
import assert from 'node:assert/strict'
import { parseAskWeather } from './parseAskWeather.js'

const cases = [
  ['Hujan, how to go 6307 tak basah?', 'Rain'],
  ['how to go library tak basah', 'Rain'],
  ["it's raining, route to audi 2", 'Rain'],
  ['is it rain now?', 'Rain'],
  ['panas gila, nak pergi kantin', 'Hot'],
  ['too hot, to library', 'Hot'],
  ['avoid the sun to 6307', 'Hot'],
  ['hot but hujan', 'Rain'],
  ['how to go 6307', null],
  ['that is a hotel', null],
  ['', null],
  [undefined, null],
]

for (const [text, want] of cases) {
  test(`weather in ${JSON.stringify(text)} is ${want}`, () => {
    assert.equal(parseAskWeather(text), want)
  })
}

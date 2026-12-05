import test from 'node:test'
import assert from 'node:assert/strict'
import { places, CANTEEN } from '../data/places.js'
import { parseAskPlaces } from './parseAskPlaces.js'

const all = [...places, CANTEEN]
const ends = (text) => {
  const { from, to } = parseAskPlaces(text, all)
  return [from?.name ?? null, to?.name ?? null]
}

const cases = [
  ["I'm in 6307 how are Jalan to Audi 2", 'Room 6307', 'Auditorium 2'],
  ['dari aud2 ke library', 'Auditorium 2', 'Library'],
  ['from canteen to 6304', 'Canteen', 'Room 6304'],
  ['how to go lib tak basah', null, 'Library'],
  ['kat 4108 nak pergi mind link', 'Lecture Theatre 4108', 'Mind Link'],
  ['from audi 1 to perpustakan', 'Auditorium 1', 'Library'],
  ['im at 6304', 'Room 6304', null],
  ['to 6306', null, null],
  ['6307 audi 2', 'Room 6307', 'Auditorium 2'],
  ['library canteen', 'Library', 'Canteen'],
  ['to library from canteen', 'Canteen', 'Library'],
  ['6304 ke library', 'Room 6304', 'Library'],
  ['Hujan, from Aud 2 how to go Library tak basah?', 'Auditorium 2', 'Library'],
]

for (const [text, from, to] of cases) {
  test(`reads: ${text}`, () => assert.deepEqual(ends(text), [from, to]))
}

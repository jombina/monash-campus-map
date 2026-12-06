import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { isPreparedQuestion, isSampleImage, isSample } from './match.js'

test('Aud 2 to Library questions are prepared', () => {
  assert.ok(isPreparedQuestion('Hujan, from Aud 2 how to go Library tak basah?'))
  assert.ok(isPreparedQuestion('auditorium 2 ke perpustakaan'))
})

test('other questions are not', () => {
  for (const q of ['Hujan, how to go Library tak basah?', 'from Aud 1 to Library', 'Fastest way to Aud 2?', '', undefined]) {
    assert.equal(isPreparedQuestion(q), false)
  }
})

test('only the exact sample screenshot matches', async () => {
  const bytes = await readFile(new URL('../../public/samples/timetable.png', import.meta.url))
  assert.equal(await isSampleImage(new Blob([bytes])), true)
  assert.equal(await isSampleImage(new Blob([bytes, 'x'])), false)
  assert.equal(await isSampleImage(null), false)
})

test('each Snap sample matches only its own option', async () => {
  const read = (f) => readFile(new URL(`../../public/samples/${f}`, import.meta.url)).then((b) => new Blob([b]))
  const poster = await read('event-poster.png')
  const sign = await read('where-i-am.jpg')
  assert.equal(await isSample('event', poster), true)
  assert.equal(await isSample('locate', sign), true)
  assert.equal(await isSample('locate', poster), false)
  assert.equal(await isSample('timetable', sign), false)
})

test('the CDN re-encoded copies of every Snap sample still match', async () => {
  const { SNAP_SAMPLES } = await import('../data/snapSamples.js')
  const fakeFile = (hex) => ({ arrayBuffer: async () => new ArrayBuffer(0), hex })
  const original = globalThis.crypto.subtle.digest
  for (const kind of ['timetable', 'locate', 'event']) {
    for (const hex of SNAP_SAMPLES[kind].servedSha256) {
      globalThis.crypto.subtle.digest = async () => Uint8Array.from(hex.match(/../g), (h) => parseInt(h, 16)).buffer
      assert.equal(await isSample(kind, fakeFile(hex)), true)
    }
  }
  globalThis.crypto.subtle.digest = original
})

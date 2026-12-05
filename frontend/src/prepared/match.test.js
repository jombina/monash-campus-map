import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { isPreparedQuestion, isSampleImage } from './match.js'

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
  const bytes = await readFile(new URL('../../e2e/fixtures/timetable.png', import.meta.url))
  assert.equal(await isSampleImage(new Blob([bytes])), true)
  assert.equal(await isSampleImage(new Blob([bytes, 'x'])), false)
  assert.equal(await isSampleImage(null), false)
})

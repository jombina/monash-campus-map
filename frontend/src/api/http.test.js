import test from 'node:test'
import assert from 'node:assert/strict'
import { postForm, TimeoutError } from './http.js'
import { ASK_TIMEOUT_MS } from './askClient.js'
import { thrownFailure, TIMED_OUT, UNREACHABLE, failureMessage } from '../state/failure.js'

// fetch that never answers until its signal aborts.
const hangingFetch = (_url, { signal }) =>
  new Promise((_, reject) => signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))

test('ask waits 50 s, then reports a timeout (not unreachable)', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  t.mock.method(globalThis, 'fetch', hangingFetch)
  assert.equal(ASK_TIMEOUT_MS, 50000)
  let settled = null
  const p = postForm('/ask', new FormData(), ASK_TIMEOUT_MS).catch((e) => (settled = e))
  t.mock.timers.tick(30000)
  await Promise.resolve()
  assert.equal(settled, null)
  t.mock.timers.tick(20000)
  await p
  assert.ok(settled instanceof TimeoutError)
  assert.equal(failureMessage(thrownFailure(settled)), TIMED_OUT)
})

test('network failure still says unreachable', async (t) => {
  t.mock.method(globalThis, 'fetch', () => Promise.reject(new TypeError('Failed to fetch')))
  const err = await postForm('/ask', new FormData(), ASK_TIMEOUT_MS).catch((e) => e)
  assert.ok(!(err instanceof TimeoutError))
  assert.equal(failureMessage(thrownFailure(err)), UNREACHABLE)
})

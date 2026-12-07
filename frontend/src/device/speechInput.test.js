import test from 'node:test'
import assert from 'node:assert/strict'
import { listenOnce } from './speechInput.js'

// Fake SpeechRecognition: each instance runs the next scripted behaviour.
const setup = (t, { gum, script }) => {
  const order = []
  const instances = []
  class FakeRec {
    constructor() {
      instances.push(this)
    }
    start() {
      order.push('recognition')
      const run = script[instances.length - 1]
      queueMicrotask(() => run?.(this))
    }
    abort() {}
  }
  const tracks = []
  const stream = { getTracks: () => [{ stop: () => tracks.push('stopped') }] }
  globalThis.window = { SpeechRecognition: FakeRec }
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      mediaDevices: {
        getUserMedia: () => {
          order.push('getUserMedia')
          return gum(stream)
        },
      },
    },
  })
  t.after(() => delete globalThis.window)
  return { order, instances, tracks }
}

const say = (words) => (rec) => rec.onresult({ results: [Object.assign([{ transcript: words }], { isFinal: true })] })
const fail = (error) => (rec) => rec.onerror({ error })

test('waits for the permission prompt, then listens', async (t) => {
  let allow
  const env = setup(t, { gum: (s) => new Promise((r) => (allow = () => r(s))), script: [say('to library')] })
  const p = listenOnce(9000)
  await new Promise((r) => setTimeout(r, 5))
  assert.deepEqual(env.order, ['getUserMedia']) // recognition not started while prompt is open
  allow()
  const out = await p
  assert.deepEqual(env.order, ['getUserMedia', 'recognition'])
  assert.equal(out.text, 'to library')
  assert.equal(out.error, null)
})

test('mic refused shows blocked, recognition never starts', async (t) => {
  const env = setup(t, { gum: () => Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' })), script: [] })
  const out = await listenOnce(9000)
  assert.equal(out.error, 'denied')
  assert.deepEqual(env.order, ['getUserMedia'])
})

test('granted, then recognition not-allowed once: retries and hears', async (t) => {
  const env = setup(t, { gum: (s) => Promise.resolve(s), script: [fail('not-allowed'), say('canteen')] })
  const out = await listenOnce(9000)
  assert.equal(env.instances.length, 2)
  assert.equal(out.text, 'canteen')
  assert.equal(out.error, null)
})

test('granted, recognition not-allowed twice: not reported as blocked', async (t) => {
  const env = setup(t, { gum: (s) => Promise.resolve(s), script: [fail('not-allowed'), fail('not-allowed')] })
  const out = await listenOnce(9000)
  assert.equal(env.instances.length, 2)
  assert.equal(out.error, 'silent')
})

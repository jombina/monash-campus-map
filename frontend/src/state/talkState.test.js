import test from 'node:test'
import assert from 'node:assert/strict'
import { talkReducer, talkLabel, TALK_IDLE } from './talkState.js'

const run = (events) => events.reduce(talkReducer, TALK_IDLE)

test('opens idle with Tap to talk', () => {
  assert.equal(TALK_IDLE, 'idle')
  assert.equal(talkLabel('idle'), 'Tap to talk')
})

test('tap listens, Done label, words heard sends', () => {
  assert.equal(run(['tap']), 'listening')
  assert.equal(talkLabel('listening'), 'Done')
  assert.equal(run(['tap', 'heard']), 'sending')
  assert.equal(run(['tap', 'heard', 'stop']), 'idle')
})

test('nothing heard shows Try again, one tap listens again', () => {
  assert.equal(run(['tap', 'nothing']), 'nothing')
  assert.equal(talkLabel('nothing'), 'Try again')
  assert.equal(run(['tap', 'nothing', 'tap']), 'listening')
})

test('stop from any state returns to idle; stray events are ignored', () => {
  for (const s of ['idle', 'listening', 'sending', 'nothing']) assert.equal(talkReducer(s, 'stop'), 'idle')
  assert.equal(talkReducer('idle', 'heard'), 'idle')
  assert.equal(talkReducer('sending', 'tap'), 'sending')
})

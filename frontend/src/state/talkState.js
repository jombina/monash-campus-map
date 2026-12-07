// The Ask sheet's one talk control:
//   idle -> listening -> sending -> idle
//                     -> nothing (nothing heard) -> listening (Try again)
// 'stop' (cancel, mic refused, sheet closed, answer back) returns to idle.
export const TALK_IDLE = 'idle'

const NEXT = {
  idle: { tap: 'listening' },
  nothing: { tap: 'listening' },
  listening: { heard: 'sending', nothing: 'nothing' },
  sending: {},
}

export function talkReducer(state, event) {
  if (event === 'stop') return TALK_IDLE
  return NEXT[state]?.[event] ?? state
}

export const talkLabel = (state) => (state === 'nothing' ? 'Try again' : state === 'listening' ? 'Done' : 'Tap to talk')

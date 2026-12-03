import sampleSnap from '../data/sampleSnap.json'
import { fakeDelay } from './fakeDelay.js'

// Same signature the real POST /snap client will have; samples double as its AI fallback.
export async function snap(_image) {
  await fakeDelay(900)
  return structuredClone(sampleSnap)
}

import sampleAsk from '../data/sampleAsk.json'
import { fakeDelay } from './fakeDelay.js'

// Same signature the real POST /ask client will have; samples double as its AI fallback.
export async function ask(_audio) {
  await fakeDelay(1100)
  return structuredClone(sampleAsk)
}

import { locate as gpsLocate } from './geolocation.js'

// Position source for the whole app. Demo mode never touches GPS: it gets a
// fixed simulated fix outside Auditorium 2. User mode uses the phone's GPS.
const SIMULATED_FIX = { lat: 3.06417, lng: 101.59996 }
let simulated = true

export function setSimulatedPosition(on) {
  simulated = on
}

export function locate(timeoutMs) {
  return simulated ? Promise.resolve({ ...SIMULATED_FIX }) : gpsLocate(timeoutMs)
}

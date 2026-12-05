import { getJson } from './http.js'

// GET /weather/now — live weather mode from the backend (Open-Meteo, cached
// 10 min server-side). One try per call: failures throw and the hook keeps
// the last known snapshot.
export function getWeatherNow() {
  return getJson('/weather/now')
}

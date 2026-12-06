import { CAMPUS_CENTER } from '../data/campusView.js'

const URL_BASE = 'https://air-quality-api.open-meteo.com/v1/air-quality'

// Open-Meteo Air Quality (free, no key) at the campus point. One try with a
// short timeout; any failure resolves null so the weather is never affected.
export async function getCampusPm25(timeoutMs = 6000) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const qs = `latitude=${CAMPUS_CENTER.lat}&longitude=${CAMPUS_CENTER.lng}&current=pm2_5,us_aqi`
    const res = await fetch(`${URL_BASE}?${qs}`, { signal: ctrl.signal })
    if (!res.ok) return null
    const json = await res.json()
    const pm = Number(json?.current?.pm2_5)
    return Number.isFinite(pm) ? pm : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

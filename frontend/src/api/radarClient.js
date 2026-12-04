// RainViewer public weather-maps API (free, no key). One try with a 5 s
// timeout; any failure resolves to [] so the map simply shows no radar.
// Responses are cached in memory for 5 minutes.

const ENDPOINT = 'https://api.rainviewer.com/public/weather-maps.json'
const TIMEOUT_MS = 5000
const CACHE_TTL_MS = 5 * 60 * 1000
const FRAME_COUNT = 6

// Tile URL constants: size 256, colour scheme 2, smooth 1, snow 1.
const TILE_SIZE = 256
const TILE_SCHEME = 2
const TILE_SMOOTH = 1
const TILE_SNOW = 1

let cache = null // { at, frames }

// Path segments are slash-separated ({size}/{z}/{x}/{y}/{colour}/{smooth}_{snow})
// — the underscore-joined form is rejected by the tile cache with a 404.
const frameUrl = (host, path) => `${host}${path}/${TILE_SIZE}/{z}/{x}/{y}/${TILE_SCHEME}/${TILE_SMOOTH}_${TILE_SNOW}.png`

async function fetchOnce() {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(ENDPOINT, { signal: ctrl.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const frames = [...(data.radar?.past ?? []), ...(data.radar?.nowcast ?? [])].slice(-FRAME_COUNT)
    return frames.map((f) => ({ time: f.time, url: frameUrl(data.host, f.path) }))
  } finally {
    clearTimeout(timer)
  }
}

// Last 6 radar frames as [{ time, url }]; [] on any error.
export async function fetchRadarFrames() {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.frames
  try {
    const frames = await fetchOnce()
    cache = { at: Date.now(), frames }
    return frames
  } catch {
    return []
  }
}

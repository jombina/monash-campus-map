import { useEffect, useRef, useState } from 'react'
import { getWeatherNow } from '../api/weatherClient.js'

const POLL_MS = 10 * 60 * 1000

// Polls /weather/now every 10 min while enabled, keeps the latest snapshot
// in state and notifies onMode(mode, data) whenever the mode changes. No
// UI. A failed poll keeps the last snapshot (the backend caches anyway and
// always answers a valid mode, so null data only means "not fetched yet").
export function useLiveWeather({ enabled, onMode }) {
  const [data, setData] = useState(null)
  const lastMode = useRef(null)
  const onModeRef = useRef(null)

  // Latest callback in a ref: the poll loop must not restart (and re-fetch)
  // just because the caller re-created onMode each render.
  useEffect(() => {
    onModeRef.current = onMode
  }, [onMode])

  useEffect(() => {
    if (!enabled) return undefined
    let alive = true

    const fetchNow = async () => {
      try {
        const fresh = await getWeatherNow()
        if (!alive) return
        setData(fresh)
        if (fresh?.mode && fresh.mode !== lastMode.current) {
          lastMode.current = fresh.mode
          onModeRef.current?.(fresh.mode, fresh)
        }
      } catch {
        // keep the last snapshot; the next poll retries
      }
    }

    fetchNow()
    const timer = setInterval(fetchNow, POLL_MS)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [enabled])

  return { data }
}

import { useEffect, useRef } from 'react'
import { fetchRadarFrames } from '../api/radarClient.js'
import { addRadar, removeRadar, setRadarAttribution, setRadarOpacity, setRadarTiles } from './radarLayer.js'
import { prefersReducedMotion } from '../ui/motion/reducedMotion.js'

// Frame loop timing: 700 ms per frame, 1.5 s pause on the last one.
const FRAME_MS = 700
const LAST_FRAME_MS = 1500
// Grace before the source is torn down so the 600 ms fade-out completes.
const FADE_OUT_GRACE_MS = 700

// Owns the live radar lifecycle while `visible` is true: fetch frames (cached
// 5 min client-side), add the source/layer under the buildings, animate the
// frames, and keep the RainViewer attribution in sync. Any failure just
// leaves the radar off.
export function useRadarOverlay(map, ready, visible) {
  const timerRef = useRef(null)
  const fadeRef = useRef(null)

  useEffect(() => {
    if (!ready || !map) return undefined
    let alive = true

    const stopTimers = () => {
      clearTimeout(timerRef.current)
      timerRef.current = null
      clearTimeout(fadeRef.current)
      fadeRef.current = null
    }

    if (!visible) {
      stopTimers()
      if (map.getLayer('rain-radar') || map.getSource('rain-radar')) {
        setRadarOpacity(map, false)
        setRadarAttribution(map, false)
        fadeRef.current = setTimeout(() => {
          if (alive) removeRadar(map)
        }, FADE_OUT_GRACE_MS)
      }
      return () => {
        alive = false
        stopTimers()
      }
    }

    let frame = 0
    const step = (frames) => {
      if (prefersReducedMotion() || frames.length < 2) return
      setRadarTiles(map, [frames[frame % frames.length].url])
      const isLast = frame % frames.length === frames.length - 1
      timerRef.current = setTimeout(() => {
        if (!alive) return
        frame += 1
        step(frames)
      }, isLast ? LAST_FRAME_MS : FRAME_MS)
    }

    fetchRadarFrames().then((frames) => {
      if (!alive || !frames.length) return
      addRadar(map, prefersReducedMotion() ? [frames.at(-1)] : [frames[0]])
      setRadarOpacity(map, true)
      setRadarAttribution(map, true)
      step(frames)
    })

    return () => {
      alive = false
      stopTimers()
    }
  }, [map, ready, visible])
}

import { useEffect, useState } from 'react'

const MEASURE_MS = 250
const asList = (selector) => (Array.isArray(selector) ? selector : [selector])

// Rect of the first element matching the selector (or list of selectors),
// re-measured while a step is open (sheets and the map move under it).
export function useTargetRect(selector) {
  const [rect, setRect] = useState(null)
  const key = selector ? asList(selector).join('|') : ''
  useEffect(() => {
    if (!key) return undefined
    const measure = () => {
      let r = null
      for (const s of key.split('|')) {
        const box = document.querySelector(s)?.getBoundingClientRect()
        if (box?.width) {
          r = box
          break
        }
      }
      setRect(r ? { top: r.top, left: r.left, width: r.width, height: r.height, bottom: r.bottom } : null)
    }
    measure()
    const t = setInterval(measure, MEASURE_MS)
    window.addEventListener('resize', measure)
    return () => {
      clearInterval(t)
      window.removeEventListener('resize', measure)
    }
  }, [key])
  return rect
}

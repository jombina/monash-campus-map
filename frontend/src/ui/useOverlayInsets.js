import { useEffect, useState } from 'react'

const GAP = 28

// Screen space taken by the overlays: from the top of the screen to the
// lowest top overlay, and from the highest bottom overlay to the bottom.
// The map pads its camera by these so the route stays in the open area.
export function useOverlayInsets(topRefs, bottomRefs) {
  const [insets, setInsets] = useState({ top: 200, bottom: 200 })
  useEffect(() => {
    const measure = () => {
      const h = window.innerHeight
      const tops = topRefs.map((r) => r.current?.getBoundingClientRect()).filter((r) => r?.height)
      const bottoms = bottomRefs.map((r) => r.current?.getBoundingClientRect()).filter((r) => r?.height)
      const top = Math.round(Math.max(0, ...tops.map((r) => r.bottom)) + GAP)
      const bottom = Math.round(h - Math.min(h, ...bottoms.map((r) => r.top)) + GAP)
      setInsets((p) => (Math.abs(p.top - top) < 8 && Math.abs(p.bottom - bottom) < 8 ? p : { top, bottom }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    for (const r of [...topRefs, ...bottomRefs]) if (r.current) ro.observe(r.current)
    window.addEventListener('resize', measure)
    // Sheets spring in; re-measure briefly so the settled size wins.
    const t = setInterval(measure, 400)
    return () => {
      ro.disconnect()
      clearInterval(t)
      window.removeEventListener('resize', measure)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return insets
}

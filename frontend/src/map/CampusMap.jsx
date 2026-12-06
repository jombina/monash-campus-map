import { useEffect, useRef } from 'react'

// The full-featured campus map (3D buildings, floor plans, indoor routing,
// zoom-gated room labels) lives in campus-map.html, served from /campus-map.html.
// The iframe exposes a tiny postMessage API (see the "Host bridge" block at
// the bottom of that file): focusStop, navigate, home.
const MAP_URL = '/campus-map.html'

export default function CampusMap({ stops, routes, focusStop, runId }) {
  const frameRef = useRef(null)
  const readyRef = useRef(false)

  useEffect(() => {
    const onMessage = (ev) => {
      if (ev.source !== frameRef.current?.contentWindow) return
      if (ev.data?.type === 'campus-map-ready') readyRef.current = true
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const post = (msg) => {
    frameRef.current?.contentWindow?.postMessage(msg, '*')
  }

  useEffect(() => {
    // runId increments on every new trip — reset to the campus overview first
    if (!readyRef.current) return
    post({ type: 'home' })
    const t = setTimeout(() => {
      if (focusStop) {
        post({ type: 'focusStop', lng: focusStop.lng, lat: focusStop.lat, level: focusStop.level, name: focusStop.name })
      } else if (stops.length > 1) {
        const first = stops[0]
        const last = stops[stops.length - 1]
        post({ type: 'focusStop', lng: last.lng, lat: last.lat, level: last.level })
        post({ type: 'focusStop', lng: first.lng, lat: first.lat, level: first.level })
      }
      if (routes.length > 1 && stops.length >= 2) {
        const from = stops.find((s) => s.id === routes[0].from) ?? stops[0]
        const to = stops.find((s) => s.id === routes[0].to) ?? stops[stops.length - 1]
        post({ type: 'navigate', fromName: from.name, toName: to.name })
      }
    }, 350)
    return () => clearTimeout(t)
  }, [runId, stops, routes, focusStop])

  return (
    <iframe
      ref={frameRef}
      src={MAP_URL}
      title="Monash Malaysia campus map"
      className="h-full w-full border-0"
      allow="fullscreen"
    />
  )
}

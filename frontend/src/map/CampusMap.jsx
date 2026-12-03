import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import campusBuildings from '../data/campusBuildings.json'
import { BASEMAP_STYLE, CAMPUS_CENTER } from '../data/campusView.js'
import { buildingLayers, floorFilter, ghostFilter, ghostLayer, glowFilter, roomColor, roomLayers, routeLayers, solidFilter } from './layers.js'
import { routeLines } from './toGeoJson.js'
import { createLevelBadge, createStopMarkers } from './markers.js'

const HOME = { center: [CAMPUS_CENTER.lng, CAMPUS_CENTER.lat], zoom: 16.8, pitch: 55, bearing: -25 }
const EMPTY = { type: 'FeatureCollection', features: [] }
const DRAW_MS = 1400
const PADDING = { top: 210, bottom: 300, left: 50, right: 50 }

function hideBasemapBuildings(map) {
  for (const layer of map.getStyle().layers) {
    if (layer['source-layer'] === 'building') map.setLayoutProperty(layer.id, 'visibility', 'none')
  }
}

export default function CampusMap({ stops, routes, focusStop, runId }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const map = new maplibregl.Map({ container: containerRef.current, style: BASEMAP_STYLE, ...HOME, attributionControl: { compact: true } })
    mapRef.current = map
    map.on('load', () => {
      hideBasemapBuildings(map)
      map.addSource('campus', { type: 'geojson', data: campusBuildings })
      map.addSource('rooms', { type: 'geojson', data: EMPTY })
      map.addSource('route', { type: 'geojson', data: routeLines([]) })
      roomLayers.forEach((l) => map.addLayer(l))
      buildingLayers.forEach((l) => map.addLayer(l))
      map.addLayer(ghostLayer)
      routeLayers.forEach((l) => map.addLayer(l))
      setReady(true)
      import('../data/campusRooms.json').then((m) => map.getSource('rooms')?.setData(m.default))
    })
    return () => map.remove()
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!ready) return
    const target = focusStop?.building ?? null
    map.setFilter('campus-glow', glowFilter(target))
    map.setFilter('campus-3d', solidFilter(target))
    map.setFilter('campus-target', ghostFilter(target))
    const onFloor = floorFilter(target, focusStop?.level)
    for (const id of ['rooms-fill', 'rooms-line', 'rooms-label']) map.setFilter(id, onFloor)
    map.setPaintProperty('rooms-fill', 'fill-color', roomColor(focusStop?.name))

    const markers = createStopMarkers(map, stops, focusStop?.id)
    if (focusStop) markers.push(createLevelBadge(map, focusStop))

    if (routes.length > 1) {
      const bounds = stops.reduce((b, s) => b.extend([s.lng, s.lat]), new maplibregl.LngLatBounds())
      const camera = map.cameraForBounds(bounds, { padding: PADDING, maxZoom: 18.2 })
      map.flyTo({ ...camera, pitch: 60, bearing: -30, duration: 1600 })
    } else if (focusStop) {
      map.flyTo({ center: [focusStop.lng, focusStop.lat], zoom: 19, pitch: 45, bearing: -20, duration: 1600, padding: { top: 120, bottom: 160 } })
    }

    const source = map.getSource('route')
    const start = performance.now()
    let frame
    const tick = (now) => {
      const t = Math.min(1, (now - start) / DRAW_MS)
      source.setData(routeLines(routes, t))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      markers.forEach((m) => m.remove())
    }
  }, [ready, runId, stops, routes, focusStop])

  return <div ref={containerRef} className="h-full w-full" />
}

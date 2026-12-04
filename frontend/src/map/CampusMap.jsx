import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import campusBuildings from '../data/campusBuildings.json'
import { BASEMAP_STYLE, CAMPUS_CENTER } from '../data/campusView.js'
import { buildingLayers, floorFilter, ghostFilter, ghostLayer, glowFilter, roomColor, roomLayers, routeLayers, solidFilter } from './layers.js'
import { routeLines } from './toGeoJson.js'
import { createDestinationPin, createEventPins, createHereMarker, createStepMarkers } from './markers.js'

const HOME = { center: [CAMPUS_CENTER.lng, CAMPUS_CENTER.lat], zoom: 16.8, pitch: 55, bearing: -25 }
const EMPTY = { type: 'FeatureCollection', features: [] }
const DRAW_MS = 800 // route draws in 800ms with a walking dot
const PADDING = { top: 210, bottom: 300, left: 50, right: 50 }

function hideBasemapBuildings(map) {
  for (const layer of map.getStyle().layers) {
    if (layer['source-layer'] === 'building') map.setLayoutProperty(layer.id, 'visibility', 'none')
  }
}

// Map tilts in on open (380ms) — CSS class on the container.
export default function CampusMap({ path, steps, stepIndex, arrived, from, to, runId, focusPin, events, onEventTap, snapPosition }) {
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

  // Route lines + step markers + camera. Redraw whenever the trip changes.
  useEffect(() => {
    const map = mapRef.current
    if (!ready) return
    const markers = []
    const target = focusPin ?? to

    map.setFilter('campus-glow', glowFilter(target?.building))
    map.setFilter('campus-3d', solidFilter(target?.building))
    map.setFilter('campus-target', ghostFilter(target?.building))
    const onFloor = floorFilter(target?.building, target?.level)
    for (const id of ['rooms-fill', 'rooms-line', 'rooms-label']) map.setFilter(id, onFloor)
    map.setPaintProperty('rooms-fill', 'fill-color', roomColor(target?.name))

    if (path?.length > 1 && steps?.length) {
      markers.push(...createStepMarkers(map, steps, path, stepIndex, arrived))
    }
    if (from) markers.push(createHereMarker(map, from))
    if (snapPosition && !from) markers.push(createHereMarker(map, snapPosition))
    if (target) markers.push(...createDestinationPin(map, target, { pulse: true, label: pinLabel(target) }))
    if (events?.length) markers.push(...createEventPins(map, events, onEventTap))

    if (path?.length > 1) {
      const bounds = path.reduce((b, p) => b.extend([p.lng, p.lat]), new maplibregl.LngLatBounds())
      const camera = map.cameraForBounds(bounds, { padding: PADDING, maxZoom: 18.2 })
      map.flyTo({ ...camera, pitch: 60, bearing: -30, duration: 1600 })
    } else if (target) {
      map.flyTo({ center: [target.lng, target.lat], zoom: 19, pitch: 45, bearing: -20, duration: 1600, padding: { top: 120, bottom: 160 } })
    }

    // Route draws in from start to end with a walking dot.
    const source = map.getSource('route')
    const start = performance.now()
    let frame
    let dotMarker = null
    const tick = (now) => {
      const t = Math.min(1, (now - start) / DRAW_MS)
      const data = routeLines(path ?? [], t)
      source.setData(data)
      if (t < 1) {
        const last = (data.features.at(-1)?.geometry.coordinates ?? []).at(-1)
        if (last && !dotMarker) {
          dotMarker = new maplibregl.Marker({ element: walkDot() }).setLngLat(last).addTo(map)
        } else if (dotMarker && last) {
          dotMarker.setLngLat(last)
        }
        frame = requestAnimationFrame(tick)
      } else if (dotMarker) {
        dotMarker.remove()
        dotMarker = null
      }
    }
    frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      markers.forEach((m) => m?.remove())
    }
  }, [ready, runId, path, steps, stepIndex, arrived, from, to, focusPin, events, onEventTap, snapPosition])

  return <div ref={containerRef} className="map-tilt-in h-full w-full" />
}

function pinLabel(target) {
  if (!target) return null
  if (target.sub) return `${target.name} · ${target.sub}`
  return target.name
}

function walkDot() {
  const node = document.createElement('div')
  node.innerHTML = '<div style="width:13px;height:13px;border-radius:9999px;background:#fff;border:3px solid #3D5CE0;box-shadow:0 2px 8px rgba(61,92,224,.5)"></div>'
  return node
}

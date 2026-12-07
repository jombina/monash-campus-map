import { useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import campusBuildings from '../data/campusBuildings.json'
import { BASEMAP_STYLE, CAMPUS_CENTER } from '../data/campusView.js'
import { altRouteLayer, buildingLabelLayer, buildingLayers, floorFilter, ghostFilter, ghostLayer, glowFilter, originRoomLayers, roomColor, roomLayers, routeLayers, routePaint, solidFilter, stepMoverLayers } from './layers.js'
import { routePalette } from './weatherPalette.js'
import { applyAtmosphere } from './atmosphere.js'
import { addRouteLabelLayers, setRouteLabels } from './routeLabelLayer.js'
import { routeLabels } from './routeLabels.js'
import { buildingLabels, routeLines, stepLines } from './toGeoJson.js'
import { createRouteDeck } from './routeDeck.js'
import { createDestinationPin, createEventPins, createHereMarker, createStepMarkers } from './markers.js'
import { eventLabel } from '../state/eventLabel.js'
import { useRadarOverlay } from './useRadarOverlay.js'
import { currentLegPoints, fitPadding, withStepStates } from './stepFocus.js'
import { settleStepMover, startStepMover } from './stepMover.js'
import { buildingAt } from '../state/pathLegs.js'
import { placeName, placeSub } from '../ui/format/placeName.js'

const HOME = { center: [CAMPUS_CENTER.lng, CAMPUS_CENTER.lat], zoom: 16.8, pitch: 55, bearing: -25 }
const SIDE_ON_BEARING = -115
const EMPTY = { type: 'FeatureCollection', features: [] }
// Default overlay insets until the app measures them (insets prop).
const DEFAULT_INSETS = { top: 200, bottom: 390 }
const SIDE_PAD = 40

function hideBasemapBuildings(map) {
  for (const layer of map.getStyle().layers) {
    if (layer['source-layer'] === 'building') map.setLayoutProperty(layer.id, 'visibility', 'none')
  }
}

export default function CampusMap({ path, altPath, steps, stepIndex, arrived, from, to, runId, focusPin, events, onEventTap, snapPosition, radarOn, weather = 'Clear', insets = DEFAULT_INSETS, onTap, walking = false }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const deckRef = useRef(null)
  const tapRef = useRef(onTap)
  const eventTapRef = useRef(onEventTap)
  const [map, setMap] = useState(null)
  const [ready, setReady] = useState(false)
  const [rooms, setRooms] = useState(null)
  // Perspective toggle: 3D tilt (default) or flat top-down, so a route hidden
  // behind tall buildings can be read from above.
  const [topDown, setTopDown] = useState(false)

  // keep the tap callbacks fresh without re-creating the map
  useEffect(() => {
    tapRef.current = onTap
    eventTapRef.current = onEventTap
  }, [onTap, onEventTap])

  useEffect(() => {
    const instance = new maplibregl.Map({ container: containerRef.current, style: BASEMAP_STYLE, ...HOME, attributionControl: { compact: true } })
    mapRef.current = instance
    setMap(instance)
    instance.on('load', () => {
      hideBasemapBuildings(instance)
      instance.addSource('campus', { type: 'geojson', data: campusBuildings })
      instance.addSource('rooms', { type: 'geojson', data: EMPTY })
      instance.addSource('route', { type: 'geojson', data: routeLines([]) })
      instance.addSource('route-alt', { type: 'geojson', data: routeLines([]) })
      roomLayers.forEach((l) => instance.addLayer(l))
      originRoomLayers.forEach((l) => instance.addLayer(l))
      buildingLayers.forEach((l) => instance.addLayer(l))
      instance.addLayer(ghostLayer)
      instance.addLayer(altRouteLayer)
      routeLayers.forEach((l) => instance.addLayer(l))
      instance.addSource('step-mover', { type: 'geojson', data: EMPTY })
      stepMoverLayers.forEach((l) => instance.addLayer(l))
      instance.addSource('campus-labels', { type: 'geojson', data: buildingLabels(campusBuildings) })
      instance.addLayer(buildingLabelLayer)
      addRouteLabelLayers(instance)
      deckRef.current = createRouteDeck(instance)
      setReady(true)
      import('../data/campusRooms.json').then((m) => {
        instance.getSource('rooms')?.setData(m.default)
        setRooms(m.default)
      })
      // Lets the e2e pass inspect rendered labels.
      if (import.meta.env.DEV) window.__naungMap = instance
    })
    // Tapping the map (outside event pins) closes the open panel.
    instance.on('click', (e) => {
      if (!e.originalEvent.defaultPrevented) tapRef.current?.()
    })
    return () => {
      deckRef.current?.destroy()
      instance.remove()
    }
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
    // While walking, the room layout follows the CURRENT step's floor so the
    // user sees the internal layout around them without zooming in manually.
    const curStep = walking && !arrived ? steps?.[Math.min(stepIndex ?? 0, (steps?.length ?? 1) - 1)] : null
    const stepBuilding = curStep ? buildingAt(curStep.point?.lng ?? curStep.points?.[0]?.lng, curStep.point?.lat ?? curStep.points?.[0]?.lat, curStep.points?.[0]?.floor ?? curStep.point?.floor) : null
    const stepFloor = curStep ? (curStep.points?.[0]?.floor ?? curStep.point?.floor) : null
    const onFloor = curStep && stepBuilding && stepFloor != null
      ? floorFilter(stepBuilding, stepFloor)
      : floorFilter(target?.building, target?.level)
    for (const id of ['rooms-fill', 'rooms-line', 'rooms-label']) map.setFilter(id, onFloor)
    map.setPaintProperty('rooms-fill', 'fill-color', roomColor(target?.name))
    // The origin floor shows its layout too (fainter copy), so both ends of
    // the walk read as indoor space; while walking the current step's floor
    // already leads, so the origin copy follows the route start.
    const originPt = path?.[0] ?? null
    const originBuilding = originPt ? buildingAt(originPt.lng, originPt.lat, originPt.floor) : null
    const originFloor = originPt?.floor ?? from?.level
    const originOnFloor = originBuilding && originFloor != null
      ? floorFilter(originBuilding, originFloor)
      : floorFilter(from?.building, from?.level)
    for (const id of ['rooms-fill-origin', 'rooms-line-origin', 'rooms-label-origin']) map.setFilter(id, originOnFloor)

    if (path?.length > 1 && steps?.length) {
      markers.push(...createStepMarkers(map, steps, path, stepIndex, arrived))
    }
    // With a route, start/end names come from the label layer (collision-aware).
    if (from) markers.push(...createHereMarker(map, from, null))
    if (snapPosition && !from) markers.push(...createHereMarker(map, snapPosition))
    if (target) markers.push(...createDestinationPin(map, target, { pulse: true, label: path?.length > 1 && target === to ? null : pinLabel(target) }))
    if (events?.length) markers.push(...createEventPins(map, events, (ev) => eventTapRef.current?.(ev), (ev) => eventLabel(ev)))

    // Fit inside the area the overlays leave open (top HUD, bottom sheets).
    // While the walk is on, the camera follows the CURRENT leg (plus the next
    // one's start) instead of the whole route; the full route is fitted when
    // the route opens, the weather moves it, or no step is being walked.
    const padding = fitPadding({ top: insets.top, bottom: insets.bottom }, map.getContainer().clientHeight, SIDE_PAD)
    // The perspective toggle (top-down vs 3D tilt): pitch and the step zoom
    // floor both follow it, so a blocked-by-buildings view can be flattened.
    const pitch = topDown ? 0 : 60
    // Walking steps happen inside buildings: keep the camera close enough
    // that the room layout (walls, room codes) is actually visible.
    const STEP_MIN_ZOOM = 18.6
    const fitBounds = (points, bearing, duration, minZoom = 0) => {
      const bounds = points.reduce((b, p) => b.extend([p.lng, p.lat]), new maplibregl.LngLatBounds())
      const camera = map.cameraForBounds(bounds, { padding, maxZoom: 19.5, bearing, pitch })
      // No fit when the overlays leave too little room: keep the camera.
      if (!camera) return
      const safe = Number.isFinite(camera.center?.lat) && Number.isFinite(camera.center?.lng) && Number.isFinite(camera.zoom)
      if (!safe) {
        // A sheet taller than the map leaves no visible area: fixed padding
        // and zoom so the camera never receives NaN values.
        map.flyTo({ center: [bounds.getCenter().lng, bounds.getCenter().lat], zoom: Math.max(16.4, minZoom), pitch, bearing, duration, padding: { top: SIDE_PAD, bottom: SIDE_PAD, left: SIDE_PAD, right: SIDE_PAD } })
        return
      }
      map.flyTo({ ...camera, zoom: Math.max(camera.zoom, minZoom), pitch, bearing, duration })
    }
    if (path?.length > 1) {
      // A route that changes floor is viewed side-on so its height reads as 3D.
      const bearing = !topDown && path.some((p) => p.floor !== path[0].floor) ? SIDE_ON_BEARING : -30
      const leg = walking ? currentLegPoints(steps, stepIndex, arrived) : null
      if (leg?.length > 1) fitBounds(leg, bearing, 1200, walking && !arrived ? STEP_MIN_ZOOM : 0)
      else fitBounds(path, bearing, 1600)
    } else if (target) {
      map.flyTo({ center: [target.lng, target.lat], zoom: 18.5, pitch: topDown ? 0 : 55, bearing: -20, duration: 1000, padding })
    } else {
      // No route on screen (trip cleared after navigation): back to the
      // campus overview instead of lingering on the last navigated spot.
      map.flyTo({ ...HOME, duration: 1400 })
    }

    return () => {
      markers.forEach((m) => m?.remove())
    }
  }, [ready, runId, path, steps, stepIndex, arrived, from, to, focusPin, events, snapPosition, insets.top, insets.bottom, walking, topDown])

  // Static route line (MapLibre) under the deck.gl walking trail; both clear
  // with the route. While the walk is on, each step's own geometry becomes
  // one feature with its state, so done legs grey out and the current leg glows.
  useEffect(() => {
    if (!ready) return
    const own = walking && steps?.length ? stepLines(withStepStates(steps, stepIndex, arrived)) : null
    mapRef.current.getSource('route').setData(own?.features?.length ? own : routeLines(path ?? []))
    mapRef.current.getSource('route-alt').setData(routeLines(altPath ?? []))
    // While walking, the deck trail gives way to the dot on the current step.
    if (path?.length > 1 && !own?.features?.length) deckRef.current?.show(path)
    else deckRef.current?.clear()
  }, [ready, path, altPath, steps, stepIndex, arrived, walking])

  // The current step's dot loops start -> end; on arrival it settles at the
  // destination.
  useEffect(() => {
    if (!ready || !walking || !steps?.length) return
    if (arrived) return settleStepMover(mapRef.current, path?.at(-1))
    const cur = steps[Math.min(stepIndex, steps.length - 1)]
    const points = cur?.points?.length ? cur.points : cur?.point ? [cur.point] : null
    return startStepMover(mapRef.current, points)
  }, [ready, walking, arrived, steps, stepIndex, path])

  // Labels along the route: start, end and nearby rooms on the route's floor.
  useEffect(() => {
    if (!ready) return
    setRouteLabels(mapRef.current, path?.length > 1 ? routeLabels(path, rooms, { from, to }) : null)
  }, [ready, path, rooms, from, to])

  // Weather look: route colours by exposure, deck glow, sky and fog.
  useEffect(() => {
    if (!ready) return
    const m = mapRef.current
    for (const [id, prop, value] of routePaint(routePalette(weather))) m.setPaintProperty(id, prop, value)
    deckRef.current?.setWeather(weather)
    applyAtmosphere(m, weather)
  }, [ready, weather])

  // Live rain radar (RainViewer): fades in under the buildings while on.
  useRadarOverlay(map, ready, radarOn)

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="map-tilt-in h-full w-full" />
      {/* perspective toggle: flatten the view when buildings block the route */}
      <button
        type="button"
        onClick={() => setTopDown((v) => !v)}
        title={topDown ? 'Switch to 3D view' : 'Switch to top-down view'}
        className="absolute right-3 top-[30%] z-10 flex -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-[#111827] shadow-md backdrop-blur"
        style={{ width: 44, height: 44 }}
      >
        <span className="material-symbols-rounded" style={{ fontSize: 22 }}>{topDown ? 'view_in_ar' : 'map'}</span>
      </button>
    </div>
  )
}

function pinLabel(target) {
  if (!target) return null
  const name = placeName(target.name) ?? target.name
  const sub = placeSub(target.sub)
  if (sub) return `${name} · ${sub}`
  return name
}

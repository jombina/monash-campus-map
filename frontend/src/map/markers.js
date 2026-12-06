import * as maplibregl from 'maplibre-gl'

function el(className, html) {
  const node = document.createElement('div')
  node.className = className
  node.innerHTML = html
  return node
}

// MapLibre positions a marker by setting `transform` on its root element, so
// any element with a CSS transform animation must sit inside a plain root.
function anchored(child) {
  const root = document.createElement('div')
  root.appendChild(child)
  return root
}

// "You are here" coral dot
export const hereDot = () =>
  '<div style="width:28px;height:28px;border-radius:9999px;background:rgba(255,138,122,.28);display:grid;place-items:center"><div style="width:15px;height:15px;border-radius:9999px;background:#FF8A7A;border:2.5px solid #fff"></div></div>'

// Numbered step dot: done = grey, current = deep periwinkle + glow,
// upcoming = white with periwinkle ring, final = mint/success when arrived.
export function createStepMarkers(map, steps, path, currentStep, arrived) {
  if (!steps?.length || !path?.length) return []
  const total = path.length - 1
  const markers = []
  steps.map((s, i) => {
    const idx =
      s.point != null
        ? nearest(path, s.point)
        : s.fraction != null
          ? Math.round(s.fraction * total)
          : i === 0
            ? 0
            : i === steps.length - 1
              ? total
              : Math.round((i / (steps.length - 1)) * total)
    const p = path[Math.min(total, Math.max(0, idx))]
    const state = arrived ? 'done' : i < currentStep ? 'done' : i === currentStep ? 'current' : 'next'
    const dot =
      state === 'current'
        ? '<div style="position:relative;width:34px;height:34px;display:grid;place-items:center"><div style="position:absolute;inset:0;border-radius:9999px;background:rgba(108,140,255,.35);animation:stepGlow 1600ms ease-in-out infinite"></div><div style="position:relative;width:26px;height:26px;border-radius:9999px;background:#3D5CE0;border:2.5px solid #fff;display:grid;place-items:center;color:#fff;font:800 11px Inter,sans-serif">' + (i + 1) + '</div></div>'
        : state === 'done'
          ? '<div style="width:22px;height:22px;border-radius:9999px;background:' + (arrived ? '#D6F5E8' : '#E5E7EB') + ';border:2px solid ' + (arrived ? '#059669' : '#9CA3AF') + ';display:grid;place-items:center;color:' + (arrived ? '#059669' : '#4B5563') + ';font:800 10px Inter,sans-serif">' + (i + 1) + '</div>'
          : '<div style="width:22px;height:22px;border-radius:9999px;background:#fff;border:2px solid #6C8CFF;display:grid;place-items:center;color:#111827;font:800 10px Inter,sans-serif">' + (i + 1) + '</div>'
    const marker = new maplibregl.Marker({ element: anchored(el('step-dot pin-bounce-in', dot)) }).setLngLat([p.lng, p.lat]).addTo(map)
    markers.push(marker)
    // bridge points carry a floor label
    if (s.point && s.chip) {
      const badge = el('float-badge glass-strong', '<span style="width:8px;height:8px;border-radius:9999px;background:#6C8CFF"></span><span>' + s.chip + '</span>')
      Object.assign(badge.style, {
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        padding: '3px 10px',
        borderRadius: '9999px',
        fontSize: '11px',
        fontWeight: '600',
        lineHeight: '15px',
        color: '#111827',
        whiteSpace: 'nowrap',
      })
      const wrap = el('', '')
      wrap.appendChild(badge)
      markers.push(new maplibregl.Marker({ element: wrap, anchor: 'bottom', offset: [0, -26] }).setLngLat([p.lng, p.lat]).addTo(map))
    }
    return marker
  })
  return markers
}

// Destination pin: glows and pulses when triggered (map flies there).
export function createDestinationPin(map, place, { pulse = true, label } = {}) {
  if (!place?.lat) return []
  const html =
    '<div style="position:relative">' +
    (pulse
      ? '<div style="position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px 0 0 -24px;border-radius:9999px;border:2.5px solid #6C8CFF;opacity:0;animation:pinHalo 900ms cubic-bezier(0.22,1,0.36,1) 3 both"></div>' +
        '<div style="position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px 0 0 -24px;border-radius:9999px;border:2px solid #9BB2FF;opacity:0;animation:pinHalo 900ms cubic-bezier(0.22,1,0.36,1) 260ms 3 both"></div>'
      : '') +
    '<div style="width:30px;height:30px;border-radius:9999px;background:#fff;border:3px solid #6C8CFF;display:grid;place-items:center;box-shadow:0 4px 14px rgba(108,140,255,.4)"><span class="icon" style="font-size:16px;color:#3D5CE0">place</span></div></div>'
  const out = [new maplibregl.Marker({ element: anchored(el('pin-bounce-in', html)) }).setLngLat([place.lng, place.lat]).addTo(map)]
  if (label) out.push(createPlaceLabel(map, place, label, { icon: 'location_on', color: '#6C8CFF', offsetY: -60 }))
  return out
}

// Floating name badge over a pin ("Library · B7 · Level 3").
export function createPlaceLabel(map, place, label, { icon, color, offsetY }) {
  const badge = el(
    'float-badge glass-strong pin-bounce-in',
    '<span class="icon" style="font-size:13px;color:' + color + '">' + icon + '</span><span style="font-weight:800;overflow:hidden;text-overflow:ellipsis">' + label + '</span>',
  )
  Object.assign(badge.style, {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '4px 12px',
    borderRadius: '9999px',
    fontSize: '13px',
    lineHeight: '18px',
    color: '#111827',
    whiteSpace: 'nowrap',
    maxWidth: '220px',
  })
  return new maplibregl.Marker({ element: anchored(badge), anchor: 'bottom', offset: [0, offsetY] }).setLngLat([place.lng, place.lat]).addTo(map)
}

// "You are here" marker, with an optional start label.
export function createHereMarker(map, point, label) {
  if (!point?.lat) return []
  const out = [new maplibregl.Marker({ element: el('', hereDot()) }).setLngLat([point.lng, point.lat]).addTo(map)]
  if (label) out.push(createPlaceLabel(map, point, label, { icon: 'trip_origin', color: '#FF8A7A', offsetY: -18 }))
  return out
}

// Event pins: separate accent colour (lavender-deep) with a star, tappable.
// labelOf(e) -> { text, past } adds a full-colour label above the pin, with
// a small "Past" chip when the event is over.
export function createEventPins(map, events, onTap, labelOf) {
  return (events ?? [])
    .filter((e) => e.lat)
    .flatMap((e) => {
      const btn = el(
        '',
        '<div style="width:38px;height:38px;border-radius:9999px;background:rgba(255,255,255,.84);backdrop-filter:blur(20px);border:2px solid #fff;box-shadow:0 8px 20px rgba(89,79,122,.28);display:grid;place-items:center"><span class="icon" style="font-size:18px;color:#594F7A">star</span></div>',
      )
      btn.style.cursor = 'pointer'
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation()
        onTap?.(e)
      })
      const pin = new maplibregl.Marker({ element: btn }).setLngLat([e.lng, e.lat]).addTo(map)
      const label = labelOf?.(e)
      return label ? [pin, eventLabelMarker(map, e, label)] : [pin]
    })
}

function eventLabelMarker(map, e, { title, detail, past }) {
  const box = document.createElement('div')
  Object.assign(box.style, {
    padding: '4px 10px', borderRadius: '12px', background: '#fff', border: '2px solid #594F7A',
    boxShadow: '0 6px 16px rgba(89,79,122,.25)', font: '700 12px/16px Inter, sans-serif', color: '#111827',
    display: 'flex', flexDirection: 'column', alignItems: 'flex-start', pointerEvents: 'none',
  })
  box.setAttribute('data-testid', 'event-label')
  const head = document.createElement('span')
  Object.assign(head.style, { display: 'flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' })
  head.textContent = title
  const sub = document.createElement('span')
  Object.assign(sub.style, { fontWeight: '600', fontSize: '11px', color: '#4B5563', whiteSpace: 'nowrap' })
  sub.textContent = detail
  box.append(head, sub)
  if (past) {
    const chip = document.createElement('span')
    chip.textContent = 'Past'
    Object.assign(chip.style, { padding: '0 6px', borderRadius: '9999px', background: '#EDE9FE', color: '#594F7A', fontSize: '11px' })
    head.append(chip)
  }
  return new maplibregl.Marker({ element: box, anchor: 'bottom', offset: [0, -24] }).setLngLat([e.lng, e.lat]).addTo(map)
}

function nearest(path, point) {
  let best = 0
  let bestD = Infinity
  for (let i = 0; i < path.length; i++) {
    const d = (path[i].lat - point.lat) ** 2 + (path[i].lng - point.lng) ** 2
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  return best
}

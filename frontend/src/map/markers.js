import * as maplibregl from 'maplibre-gl'

function el(className, html) {
  const node = document.createElement('div')
  node.className = className
  node.innerHTML = html
  return node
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
        ? '<div style="position:relative;width:34px;height:34px;display:grid;place-items:center"><div style="position:absolute;inset:0;border-radius:9999px;background:rgba(108,140,255,.35);animation:stepGlow 1600ms ease-in-out infinite"></div><div style="position:relative;width:26px;height:26px;border-radius:9999px;background:#3D5CE0;border:2.5px solid #fff;display:grid;place-items:center;color:#fff;font:800 11px Nunito,sans-serif">' + (i + 1) + '</div></div>'
        : state === 'done'
          ? '<div style="width:22px;height:22px;border-radius:9999px;background:' + (arrived ? '#D6F5E8' : '#E5E7EB') + ';border:2px solid ' + (arrived ? '#059669' : '#9CA3AF') + ';display:grid;place-items:center;color:' + (arrived ? '#059669' : '#4B5563') + ';font:800 10px Nunito,sans-serif">' + (i + 1) + '</div>'
          : '<div style="width:22px;height:22px;border-radius:9999px;background:#fff;border:2px solid #6C8CFF;display:grid;place-items:center;color:#111827;font:800 10px Nunito,sans-serif">' + (i + 1) + '</div>'
    const marker = new maplibregl.Marker({ element: el('step-dot pin-bounce-in', dot) }).setLngLat([p.lng, p.lat]).addTo(map)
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
  const out = [new maplibregl.Marker({ element: el('pin-bounce-in', html) }).setLngLat([place.lng, place.lat]).addTo(map)]
  if (label) {
    const badge = el(
      'float-badge glass-strong pin-bounce-in',
      '<span class="icon" style="font-size:13px;color:#6C8CFF">location_on</span><span style="font-weight:800">' + label + '</span>',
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
    })
    const wrap = el('', '')
    wrap.appendChild(badge)
    out.push(new maplibregl.Marker({ element: wrap, anchor: 'bottom', offset: [0, -60] }).setLngLat([place.lng, place.lat]).addTo(map))
  }
  return out
}

// "You are here" marker
export function createHereMarker(map, point) {
  if (!point?.lat) return null
  return new maplibregl.Marker({ element: el('', hereDot()) }).setLngLat([point.lng, point.lat]).addTo(map)
}

// Event pins: separate accent colour (lavender-deep) with a star, tappable.
export function createEventPins(map, events, onTap) {
  return (events ?? [])
    .filter((e) => e.lat)
    .map((e) => {
      const btn = el(
        '',
        '<div style="width:38px;height:38px;border-radius:9999px;background:rgba(255,255,255,.84);backdrop-filter:blur(20px);border:2px solid #fff;box-shadow:0 8px 20px rgba(89,79,122,.28);display:grid;place-items:center"><span class="icon" style="font-size:18px;color:#594F7A">star</span></div>',
      )
      btn.style.cursor = 'pointer'
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation()
        onTap?.(e)
      })
      return new maplibregl.Marker({ element: btn }).setLngLat([e.lng, e.lat]).addTo(map)
    })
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

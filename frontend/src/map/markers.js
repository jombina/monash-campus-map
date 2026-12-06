import * as maplibregl from 'maplibre-gl'

function el(className, html) {
  const node = document.createElement('div')
  node.className = className
  node.innerHTML = html
  return node
}

const startDot = '<div style="width:28px;height:28px;border-radius:9999px;background:rgba(255,138,122,.28);display:grid;place-items:center"><div style="width:15px;height:15px;border-radius:9999px;background:#FF8A7A;border:2.5px solid #fff"></div></div>'
const stopDot = (color) => `<div style="width:14px;height:14px;border-radius:9999px;background:#fff;border:3px solid ${color}"></div>`

export function createStopMarkers(map, stops, focusStopId) {
  return stops.map((stop, i) => {
    const html = i === 0 ? startDot : stopDot(stop.id === focusStopId ? '#6C8CFF' : '#FF8A7A')
    return new maplibregl.Marker({ element: el('', html) }).setLngLat([stop.lng, stop.lat]).addTo(map)
  })
}

export function createLevelBadge(map, stop) {
  const badge = el('float-badge glass-strong', `<span style="width:10px;height:10px;border-radius:9999px;background:#6C8CFF"></span><span>Level ${stop.level}</span>`)
  Object.assign(badge.style, { display: 'flex', alignItems: 'center', gap: '6px', padding: '4px 12px', borderRadius: '9999px', fontSize: '13px', fontWeight: '500', lineHeight: '18px', color: '#111827', whiteSpace: 'nowrap' })
  const wrap = el('', '')
  wrap.appendChild(badge)
  return new maplibregl.Marker({ element: wrap, anchor: 'bottom', offset: [0, -90] }).setLngLat([stop.lng, stop.lat]).addTo(map)
}

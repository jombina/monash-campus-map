// Pure class helpers: stable keys for scanned classes, the student's edits
// merged over them, and the row title. No React, no storage.

const norm = (v) => String(v ?? '').trim()

// "FIT1058 · Applied". The type wins over unitName; generic or repeated
// words ("Class", the unit code again) are left out.
export function classTitle(c = {}) {
  const code = norm(c.unitCode)
  const kind = [c.type, c.unitName].map(norm).find((k) => k && k !== 'Class' && k.toLowerCase() !== code.toLowerCase())
  if (code && kind) return `${code} · ${kind}`
  return code || kind || norm(c.room) || 'Class'
}

// Key from the scanned values, so an edit still finds its class after the
// same timetable is scanned again. Same-unit same-time twins get #2, #3.
export function withKeys(items = []) {
  const seen = new Map()
  return items.map((c) => {
    const base = [c.unitCode, c.type, c.day, c.startTime].map(norm).join('|')
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    return {
      ...c,
      key: n === 1 ? base : `${base}#${n}`,
      needsPlace: c.needsPlace ?? c.resolved === false,
    }
  })
}

// edits: { [key]: patch | { deleted: true } }; keys starting "added-" are
// classes the student typed in themselves (full class objects).
export function applyClassEdits(timetable = [], edits = {}) {
  const merged = []
  for (const c of timetable) {
    const e = c.key ? edits[c.key] : null
    if (e?.deleted) continue
    merged.push(e ? { ...c, ...e } : c)
  }
  for (const [key, e] of Object.entries(edits)) {
    if (key.startsWith('added-') && !e.deleted) merged.push({ ...e, key })
  }
  return merged
}

export const newClassKey = (edits = {}) => {
  let n = Object.keys(edits).filter((k) => k.startsWith('added-')).length + 1
  while (edits[`added-${n}`]) n += 1
  return `added-${n}`
}

// A place from the picker becomes the class's room fields.
export const placePatch = (p) => ({
  room: p.name,
  placeId: p.id,
  lat: p.lat,
  lng: p.lng,
  level: p.level,
  building: p.building,
  resolved: true,
  needsPlace: false,
})

// An unread row prefilled into the editor: whatever was read, no place yet.
export const draftFromUnread = (u = {}) => ({
  unitCode: norm(u.unitCode),
  type: norm(u.type) || 'Class',
  day: norm(u.day),
  startTime: norm(u.startTime),
  endTime: norm(u.endTime),
  room: norm(u.room),
  text: norm(u.text),
  needsPlace: true,
  resolved: false,
})

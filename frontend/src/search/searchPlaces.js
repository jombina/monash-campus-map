import { matchPlaces } from './parseAskPlaces.js'

const LIMIT = 8

const words = (text) => text.toLowerCase().replace(/\./g, '').match(/[a-z0-9]+/g) ?? []

// "6A-3-6308" is the door-sign form of room 6308.
const normalise = (query) => query.trim().replace(/^\d[a-z]?-\d-(?=\d{4})/i, '')

const toPlace = ([id, name, building, level, lat, lng]) => ({
  id, key: `poi-${id}`, name, sub: `${building} · Level ${level}`, building, level, lat, lng,
})

// Rows come from data/poiIndex.json. Exact name or room code first, then the
// curated places, then partial matches from the full list. A query token may
// also sit INSIDE a room code — typing "9402" finds "Room M9402" without the
// letter the sign shows.
export function searchPlaces(curated, rows, query) {
  const text = normalise(query)
  const asked = words(text)
  if (!rows || !asked.length) return matchPlaces(curated, text)

  const phrase = asked.join(' ')
  const code = phrase.replace(/^room /, '')
  const isExact = (name) => {
    const said = words(name).join(' ')
    return said === phrase || said === `room ${phrase}`
  }
  const tokenIn = (a, ws) => ws.some((w) => w.startsWith(a) || w.includes(a))
  const listed = new Set(curated.map((p) => p.id))
  // Prefix hits are strong, substring hits weaker; keep the split so "630"
  // still ranks Room 6307 above rooms that merely contain "630" mid-code.
  const prefix = []
  const inside = []
  for (const r of rows) {
    if (listed.has(r[0])) continue
    const ws = words(`${r[1]} ${r[6]}`)
    if (asked.every((a) => ws.some((w) => w.startsWith(a)))) prefix.push(r)
    else if (asked.every((a) => tokenIn(a, ws))) inside.push(r)
  }
  const anyHit = prefix.length + inside.length
  const near = matchPlaces(curated, text)
  // matchPlaces' loose any-word fallback would bury a precise hit from the full list.
  const strict = near.filter((p) => !anyHit || asked.every((a) => words(`${p.name} ${p.sub}`).some((w) => w.startsWith(a))))

  return [
    ...curated.filter((p) => isExact(p.name) || p.codes?.includes(code)),
    ...prefix.filter((r) => isExact(r[1])).map(toPlace),
    ...strict.filter((p) => !isExact(p.name) && !p.codes?.includes(code)),
    ...prefix.filter((r) => !isExact(r[1])).map(toPlace),
    ...inside.map(toPlace),
  ].slice(0, LIMIT)
}

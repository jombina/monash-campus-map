import { matchPlaces } from './parseAskPlaces.js'

const LIMIT = 8

const words = (text) => text.toLowerCase().replace(/\./g, '').match(/[a-z0-9]+/g) ?? []

// "6A-3-6308" is the door-sign form of room 6308.
const normalise = (query) => query.trim().replace(/^\d[a-z]?-\d-(?=\d{4})/i, '')

const toPlace = ([id, name, building, level, lat, lng]) => ({
  id, key: `poi-${id}`, name, sub: `${building} · Level ${level}`, building, level, lat, lng,
})

// Rows come from data/poiIndex.json. Exact name or room code first, then the
// curated places, then partial matches from the full list.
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
  const listed = new Set(curated.map((p) => p.id))
  const others = rows.filter((r) => !listed.has(r[0]) && asked.every((a) => words(`${r[1]} ${r[6]}`).some((w) => w.startsWith(a))))
  const near = matchPlaces(curated, text)
  // matchPlaces' loose any-word fallback would bury a precise hit from the full list.
  const strict = near.filter((p) => !others.length || asked.every((a) => words(`${p.name} ${p.sub}`).some((w) => w.startsWith(a))))

  return [
    ...curated.filter((p) => isExact(p.name) || p.codes?.includes(code)),
    ...others.filter((r) => isExact(r[1])).map(toPlace),
    ...strict.filter((p) => !isExact(p.name) && !p.codes?.includes(code)),
    ...others.filter((r) => !isExact(r[1])).map(toPlace),
  ].slice(0, LIMIT)
}

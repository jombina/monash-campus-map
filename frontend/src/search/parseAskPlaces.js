// Pull start/destination places out of a free-text question. Only places
// the user actually names are returned; nothing is assumed.
const ALIASES = {
  1000776049: ['auditorium 2', 'aud 2', 'aud2', 'audi 2', 'audi2', 'audi', 'auditorium two', 'auditorium'],
  1000775194: ['auditorium 1', 'aud 1', 'aud1', 'audi 1', 'audi1', 'auditorium one'],
  1000774330: ['library', 'lib', 'perpustakaan'],
  1000776043: ['canteen', 'cafeteria', 'kantin'],
  1000776533: ['mind link', 'mindlink'],
  1000772258: ['exam hall', 'mmdac'],
  1000774027: ['active learning'],
  1001017082: ['health', 'wellness', 'clinic'],
  1000770864: ['badminton', 'sports centre'],
  1001888933: ['sports field', 'field'],
  1001888932: ['multi-purpose court', 'court'],
  1222980: ['western car park'],
  1222981: ['northern car park'],
}

const NUMBERED = /^(?:room|lecture theatre) (\d{4})$/
const START = /\b(?:i ?m (?:in|at)|i am (?:in|at)|at|dekat|kat|from|dari)\b/g
const DEST = /\b(?:to|ke|pergi|go)\b/g

const words = (text) => text.toLowerCase().replace(/['’]/g, '').match(/[a-z0-9]+/g) ?? []

function namesOf(place) {
  const name = place.name.toLowerCase()
  const room = NUMBERED.exec(name)?.[1]
  return [name, ...(room ? [room] : []), ...(ALIASES[place.id] ?? [])]
}

// At most one letter inserted, dropped or swapped for another.
function oneEditApart(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i += 1
  const skipA = a.length >= b.length ? 1 : 0
  const skipB = b.length >= a.length ? 1 : 0
  return a.slice(i + skipA) === b.slice(i + skipB)
}

// Numbers must match exactly: 6304 is not a typo of 6307.
const digits = (s) => s.replace(/\D/g, '')
const isTypo = (heard, name) => name.length >= 4 && digits(heard) === digits(name) && oneEditApart(heard, name)

// Named places in the order they appear. Exact names claim their words first,
// longest first, so "audi 1" is never read as "audi".
function mentions(text, places) {
  const heard = words(text)
  const names = places
    .flatMap((place) => namesOf(place).map((n) => ({ place, name: words(n).join(' '), size: words(n).length })))
    .sort((a, b) => b.name.length - a.name.length)
  const taken = new Set()
  const hits = []
  for (const matches of [(h, n) => h === n, isTypo]) {
    for (const { place, name, size } of names) {
      for (let at = 0; at + size <= heard.length; at += 1) {
        const span = heard.slice(at, at + size)
        if (span.some((_, i) => taken.has(at + i)) || !matches(span.join(' '), name)) continue
        span.forEach((_, i) => taken.add(at + i))
        hits.push({ place, at, end: at + size })
      }
    }
  }
  return hits.sort((a, b) => a.at - b.at).filter((h, i, all) => all.findIndex((o) => o.place.id === h.place.id) === i)
}

// The last start or destination word in the stretch before a place.
function role(before) {
  const last = (marker) => Math.max(-1, ...[...before.matchAll(marker)].map((m) => m.index))
  const start = last(START)
  const dest = last(DEST)
  if (start === dest) return null
  return start > dest ? 'from' : 'to'
}

export function parseAskPlaces(text, places) {
  if (!text?.trim()) return { from: null, to: null }
  const heard = words(text)
  const hits = mentions(text, places)
  const marked = hits.map((h, i) => ({ ...h, role: role(heard.slice(hits[i - 1]?.end ?? 0, h.at).join(' ')) }))
  let from = marked.find((h) => h.role === 'from') ?? null
  let to = marked.find((h) => h.role === 'to') ?? null
  const bare = marked.filter((h) => !h.role)
  // Markers win; otherwise the first place named is the start, the second the destination.
  if (!from && (to ? bare.length : bare.length > 1)) from = bare.shift()
  to ??= bare.find((h) => h !== from) ?? null
  return { from: from?.place ?? null, to: to?.place ?? null }
}

// Places matching a search box: substring first, else any word of 3+ letters.
export function matchPlaces(places, query) {
  const q = query.trim().toLowerCase()
  if (!q) return places
  const direct = places.filter((p) => p.name.toLowerCase().includes(q) || p.sub.toLowerCase().includes(q))
  if (direct.length) return direct
  const named = mentions(q, places).map((h) => h.place)
  if (named.length) return named
  const words = q.split(/[^a-z0-9]+/).filter((w) => w.length >= 3)
  return places.filter((p) => words.some((w) => p.name.toLowerCase().includes(w)))
}
